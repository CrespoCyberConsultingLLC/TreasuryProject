/**
 * Batch verification hook — client-orchestrated queue with bounded concurrency.
 *
 * Processes N files in parallel (default 3, capped by VITE_BATCH_CONCURRENCY env var).
 * Each item follows the same pipeline as single-label: resizeToJpeg → POST /api/verify.
 *
 * Concurrency control uses refs alongside React state: refs are read synchronously
 * inside async callbacks (where stale closure state would be wrong), while state
 * drives re-renders for the UI. The batchIdRef is incremented on each start/cancel
 * so that in-flight callbacks from a previous batch silently no-op.
 */
import { useMemo, useRef, useState } from 'react'
import { resizeToJpeg } from '../lib/image/resize'
import type { ApplicationData, VerifyResult } from '../types/label'

export type BatchItemStatus = 'pending' | 'processing' | 'done' | 'error'

export interface BatchItem {
  id: string
  file: File
  status: BatchItemStatus
  result: VerifyResult | null
  error: string | null
}

export interface BatchProgress {
  completed: number
  total: number
}

export interface UseBatchOptions {
  concurrency?: number
}

export interface UseBatchReturn {
  items: BatchItem[]
  progress: BatchProgress
  running: boolean
  paused: boolean
  canceled: boolean
  start: (files: File[], appData: ApplicationData) => void
  pause: () => void
  resume: () => void
  cancel: () => void
  reset: () => void
}

/** Default parallel requests — balances throughput vs server load for a Vercel hobby plan. */
const DEFAULT_CONCURRENCY = 3

export function useBatch(options: UseBatchOptions = {}): UseBatchReturn {
  const [items, setItems] = useState<BatchItem[]>([])
  const [running, setRunning] = useState(false)
  const [paused, setPaused] = useState(false)
  const [canceled, setCanceled] = useState(false)

  const filesRef = useRef<File[]>([])
  const appDataRef = useRef<ApplicationData | null>(null)
  const controllersRef = useRef<Map<number, AbortController>>(new Map())
  const nextIndexRef = useRef(0)
  const activeCountRef = useRef(0)
  const batchIdRef = useRef(0)
  // Refs mirror state for use inside async callbacks where closures would capture stale values.
  const pausedRef = useRef(false)
  const canceledRef = useRef(false)
  const runningRef = useRef(false)

  const progress = useMemo(
    () => ({
      completed: items.filter((item) => item.status === 'done' || item.status === 'error').length,
      total: items.length,
    }),
    [items],
  )

  function updateItem(index: number, update: Partial<BatchItem>) {
    setItems((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...update } : item)),
    )
  }

  function abortCurrentBatch() {
    controllersRef.current.forEach((controller) => {
      controller.abort()
    })
    controllersRef.current.clear()
    activeCountRef.current = 0
  }

  function dispatchMore(batchId: number) {
    const appData = appDataRef.current
    if (
      batchId !== batchIdRef.current ||
      appData === null ||
      pausedRef.current ||
      canceledRef.current
    ) {
      return
    }

    while (
      activeCountRef.current < resolveBatchConcurrency(options.concurrency) &&
      nextIndexRef.current < filesRef.current.length &&
      !pausedRef.current &&
      !canceledRef.current
    ) {
      const index = nextIndexRef.current
      const file = filesRef.current[index]
      nextIndexRef.current += 1

      if (!file) continue

      const controller = new AbortController()
      controllersRef.current.set(index, controller)
      activeCountRef.current += 1
      updateItem(index, { status: 'processing', error: null, result: null })
      void processItem(batchId, index, file, appData, controller)
    }

    finishIfDrained(batchId)
  }

  async function processItem(
    batchId: number,
    index: number,
    file: File,
    appData: ApplicationData,
    controller: AbortController,
  ) {
    try {
      const result = await verifyBatchItem(appData, file, controller.signal)
      if (batchId !== batchIdRef.current || controller.signal.aborted) return
      updateItem(index, { status: 'done', result, error: null })
    } catch (error) {
      if (batchId !== batchIdRef.current || controller.signal.aborted) return
      updateItem(index, { status: 'error', result: null, error: messageForError(error) })
    } finally {
      if (batchId === batchIdRef.current) {
        controllersRef.current.delete(index)
        activeCountRef.current = Math.max(0, activeCountRef.current - 1)
        dispatchMore(batchId)
        finishIfDrained(batchId)
      }
    }
  }

  function finishIfDrained(batchId: number) {
    if (
      batchId === batchIdRef.current &&
      activeCountRef.current === 0 &&
      nextIndexRef.current >= filesRef.current.length
    ) {
      runningRef.current = false
      setRunning(false)
      setPaused(false)
      pausedRef.current = false
    }
  }

  function start(files: File[], appData: ApplicationData) {
    abortCurrentBatch()
    const batchId = batchIdRef.current + 1
    batchIdRef.current = batchId
    filesRef.current = [...files]
    appDataRef.current = appData
    nextIndexRef.current = 0
    activeCountRef.current = 0
    pausedRef.current = false
    canceledRef.current = false

    setItems(
      files.map((file, index) => ({
        id: `${batchId}-${index}-${file.name}`,
        file,
        status: 'pending',
        result: null,
        error: null,
      })),
    )
    const willRun = files.length > 0
    runningRef.current = willRun
    setRunning(willRun)
    setPaused(false)
    setCanceled(false)

    if (files.length > 0) {
      dispatchMore(batchId)
    }
  }

  function pause() {
    if (canceledRef.current || !runningRef.current || filesRef.current.length === 0) return
    pausedRef.current = true
    setPaused(true)
  }

  function resume() {
    if (canceledRef.current || !runningRef.current || filesRef.current.length === 0) return
    pausedRef.current = false
    setPaused(false)
    setRunning(true)
    dispatchMore(batchIdRef.current)
  }

  function cancel() {
    if (filesRef.current.length === 0 && items.length === 0) return
    canceledRef.current = true
    pausedRef.current = false
    abortCurrentBatch()
    nextIndexRef.current = filesRef.current.length
    batchIdRef.current += 1
    setItems((current) =>
      current.map((item) =>
        item.status === 'done'
          ? item
          : { ...item, status: 'error', result: null, error: 'Batch was canceled.' },
      ),
    )
    runningRef.current = false
    setRunning(false)
    setPaused(false)
    setCanceled(true)
  }

  function reset() {
    abortCurrentBatch()
    batchIdRef.current += 1
    filesRef.current = []
    appDataRef.current = null
    nextIndexRef.current = 0
    pausedRef.current = false
    canceledRef.current = false
    setItems([])
    runningRef.current = false
    setRunning(false)
    setPaused(false)
    setCanceled(false)
  }

  return { items, progress, running, paused, canceled, start, pause, resume, cancel, reset }
}

async function verifyBatchItem(
  appData: ApplicationData,
  file: File,
  signal: AbortSignal,
): Promise<VerifyResult> {
  let resized: Awaited<ReturnType<typeof resizeToJpeg>>
  try {
    resized = await resizeToJpeg(file)
  } catch {
    throw new Error('Failed to process image.')
  }

  if (signal.aborted) {
    throw new DOMException('Aborted', 'AbortError')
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
      signal,
    })
  } catch {
    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError')
    }
    throw new Error('Could not reach the server. Check your connection.')
  }

  if (!response.ok) {
    throw new Error(await readServerMessage(response))
  }

  const json: unknown = await response.json()
  if (!isVerifyResult(json)) {
    throw new Error('Received an unexpected response from the server.')
  }
  return json
}

async function readServerMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json()
    if (isRecord(body)) {
      const error = body.error
      const message = body.message
      if (typeof error === 'string') return error
      if (typeof message === 'string') return message
    }
  } catch {
    return `Server error ${response.status}`
  }
  return `Server error ${response.status}`
}

function messageForError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message
  }
  return 'Verification failed. Try this label again.'
}

function isVerifyResult(value: unknown): value is VerifyResult {
  if (!isRecord(value)) return false
  return (
    Array.isArray(value.verdicts) &&
    typeof value.overall === 'string' &&
    isRecord(value.timings) &&
    typeof value.usedRetryModel === 'boolean'
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function resolveBatchConcurrency(requested?: number): number {
  const requestedConcurrency = normalizeConcurrency(requested ?? DEFAULT_CONCURRENCY)
  const envLimit = parseConcurrencyValue(import.meta.env.VITE_BATCH_CONCURRENCY)
  return envLimit === null ? requestedConcurrency : Math.min(requestedConcurrency, envLimit)
}

function normalizeConcurrency(value: number): number {
  if (!Number.isFinite(value) || value < 1) {
    return DEFAULT_CONCURRENCY
  }
  return Math.floor(value)
}

function parseConcurrencyValue(value: unknown): number | null {
  if (typeof value !== 'string' || value.trim() === '') {
    return null
  }

  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 1) {
    return null
  }
  return Math.floor(parsed)
}
