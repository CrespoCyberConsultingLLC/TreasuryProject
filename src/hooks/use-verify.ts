/**
 * Single-label verification hook.
 *
 * Orchestrates: client-side resize (resize.ts) → POST /api/verify → result state.
 * An AbortController is held in a ref so that calling verify() a second time
 * before the first finishes automatically cancels the in-flight request — the
 * component never sees a stale result from a superseded upload.
 */
import { useState, useRef } from 'react'
import type { ApplicationData, VerifyResult } from '../types/label'
import { resizeToJpeg } from '../lib/image/resize'

export interface UseVerifyReturn {
  verify: (appData: ApplicationData, file: File) => Promise<void>
  result: VerifyResult | null
  error: string | null
  loading: boolean
  reset: () => void
}

export function useVerify(): UseVerifyReturn {
  const [result, setResult] = useState<VerifyResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  function reset() {
    abortRef.current?.abort()
    abortRef.current = null
    setResult(null)
    setError(null)
    setLoading(false)
  }

  async function verify(appData: ApplicationData, file: File): Promise<void> {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setError(null)
    setResult(null)

    let resized: Awaited<ReturnType<typeof resizeToJpeg>>
    try {
      resized = await resizeToJpeg(file)
    } catch {
      if (controller.signal.aborted) return
      setError('Failed to process image.')
      setLoading(false)
      return
    }

    let response: Response
    try {
      response = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          application: appData,
          image: resized.base64,
          media_type: 'image/jpeg',
        }),
        signal: controller.signal,
      })
    } catch (err) {
      if (controller.signal.aborted) return
      void err
      setError('Could not reach the server. Check your connection.')
      setLoading(false)
      return
    }

    if (!response.ok) {
      let message: string
      try {
        const body = (await response.json()) as { error?: string; message?: string }
        message = body.error ?? body.message ?? `Server error ${response.status}`
      } catch {
        message = `Server error ${response.status}`
      }
      if (controller.signal.aborted) return
      setError(message)
      setLoading(false)
      return
    }

    let data: VerifyResult
    try {
      const json: unknown = await response.json()
      if (
        typeof json !== 'object' ||
        json === null ||
        !Array.isArray((json as Record<string, unknown>).verdicts) ||
        typeof (json as Record<string, unknown>).overall !== 'string'
      ) {
        throw new Error('Unexpected response shape')
      }
      data = json as VerifyResult
    } catch {
      if (controller.signal.aborted) return
      setError('Received an unexpected response from the server.')
      setLoading(false)
      return
    }

    if (controller.signal.aborted) return
    setResult(data)
    setLoading(false)
  }

  return { verify, result, error, loading, reset }
}
