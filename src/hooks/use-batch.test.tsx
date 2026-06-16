// @vitest-environment jsdom

import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useBatch } from './use-batch'
import { resizeToJpeg } from '../lib/image/resize'
import type { ApplicationData, VerifyResult } from '../types/label'

vi.mock('../lib/image/resize', () => ({
  resizeToJpeg: vi.fn(),
}))

const APP_DATA: ApplicationData = {
  brand_name: 'Blackwood Reserve',
  class_type: 'Straight Bourbon Whiskey',
  abv: 45,
  net_contents: '750 mL',
  commodity: 'spirits',
}

const VERIFY_RESULT: VerifyResult = {
  verdicts: [
    {
      field: 'brand_name',
      status: 'MATCH',
      expected: 'Blackwood Reserve',
      extracted: 'Blackwood Reserve',
      note: 'Exact match',
      confidence: 'high',
    },
  ],
  overall: 'MATCH',
  timings: { extractMs: 100, compareMs: 10, totalMs: 110 },
  usedRetryModel: false,
}

type FetchCall = {
  resolve: (response: Response) => void
  reject: (error: Error) => void
  signal: AbortSignal
}

function makeFiles(count: number): File[] {
  return Array.from(
    { length: count },
    (_, index) => new File([`file-${index}`], `label-${index + 1}.jpg`, { type: 'image/jpeg' }),
  )
}

function installResizeMock() {
  vi.mocked(resizeToJpeg).mockImplementation(async (file: File) => ({
    base64: `base64-${file.name}`,
    mediaType: 'image/jpeg',
    byteLength: 100,
  }))
}

function installFetchMock() {
  const calls: FetchCall[] = []

  const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
    return new Promise<Response>((resolve, reject) => {
      const signal = init?.signal
      if (!(signal instanceof AbortSignal)) {
        reject(new Error('Missing abort signal'))
        return
      }

      const call: FetchCall = { resolve, reject, signal }
      calls.push(call)

      if (signal.aborted) {
        reject(new DOMException('Aborted', 'AbortError'))
        return
      }

      signal.addEventListener(
        'abort',
        () => {
          reject(new DOMException('Aborted', 'AbortError'))
        },
        { once: true },
      )
    })
  })

  vi.stubGlobal('fetch', fetchMock)
  return { calls, fetchMock }
}

function okResponse(result: VerifyResult = VERIFY_RESULT): Response {
  return new Response(JSON.stringify(result), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function waitForFetchCalls(calls: FetchCall[], count: number) {
  await waitFor(() => {
    expect(calls).toHaveLength(count)
  })
}

describe('useBatch', () => {
  beforeEach(() => {
    installResizeMock()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('starts with an empty queue and zero progress', () => {
    const { result } = renderHook(() => useBatch())

    expect(result.current.items).toEqual([])
    expect(result.current.progress).toEqual({ completed: 0, total: 0 })
    expect(result.current.running).toBe(false)
    expect(result.current.paused).toBe(false)
    expect(result.current.canceled).toBe(false)
  })

  it('dispatches up to three items concurrently by default', async () => {
    const { calls } = installFetchMock()
    const files = makeFiles(5)
    const { result } = renderHook(() => useBatch())

    act(() => {
      result.current.start(files, APP_DATA)
    })

    await waitForFetchCalls(calls, 3)

    expect(result.current.items.map((item) => item.status)).toEqual([
      'processing',
      'processing',
      'processing',
      'pending',
      'pending',
    ])
  })

  it('tracks done items, results, and completed progress', async () => {
    const { calls } = installFetchMock()
    const files = makeFiles(2)
    const { result } = renderHook(() => useBatch({ concurrency: 2 }))

    act(() => {
      result.current.start(files, APP_DATA)
    })
    await waitForFetchCalls(calls, 2)

    act(() => {
      calls[0]?.resolve(okResponse())
      calls[1]?.resolve(okResponse({ ...VERIFY_RESULT, overall: 'NEEDS_REVIEW' }))
    })

    await waitFor(() => {
      expect(result.current.progress).toEqual({ completed: 2, total: 2 })
    })
    expect(result.current.items[0]?.status).toBe('done')
    expect(result.current.items[0]?.result?.overall).toBe('MATCH')
    expect(result.current.items[1]?.status).toBe('done')
    expect(result.current.items[1]?.result?.overall).toBe('NEEDS_REVIEW')
    expect(result.current.running).toBe(false)
  })

  it('caps requested concurrency by VITE_BATCH_CONCURRENCY from the environment', async () => {
    vi.stubEnv('VITE_BATCH_CONCURRENCY', '2')
    const { calls } = installFetchMock()
    const files = makeFiles(4)
    const { result } = renderHook(() => useBatch({ concurrency: 5 }))

    act(() => {
      result.current.start(files, APP_DATA)
    })

    await waitForFetchCalls(calls, 2)
    expect(result.current.items.map((item) => item.status)).toEqual([
      'processing',
      'processing',
      'pending',
      'pending',
    ])
  })

  it('pause allows in-flight items to finish without dispatching new items', async () => {
    const { calls } = installFetchMock()
    const files = makeFiles(4)
    const { result } = renderHook(() => useBatch({ concurrency: 2 }))

    act(() => {
      result.current.start(files, APP_DATA)
    })
    await waitForFetchCalls(calls, 2)

    act(() => {
      result.current.pause()
      calls[0]?.resolve(okResponse())
      calls[1]?.resolve(okResponse())
    })

    await waitFor(() => {
      expect(result.current.progress).toEqual({ completed: 2, total: 4 })
    })
    expect(calls).toHaveLength(2)
    expect(result.current.items.map((item) => item.status)).toEqual([
      'done',
      'done',
      'pending',
      'pending',
    ])
    expect(result.current.paused).toBe(true)
    expect(result.current.running).toBe(true)
  })

  it('resume continues dispatching pending items after a pause', async () => {
    const { calls } = installFetchMock()
    const files = makeFiles(3)
    const { result } = renderHook(() => useBatch({ concurrency: 1 }))

    act(() => {
      result.current.start(files, APP_DATA)
    })
    await waitForFetchCalls(calls, 1)

    act(() => {
      result.current.pause()
      calls[0]?.resolve(okResponse())
    })
    await waitFor(() => {
      expect(result.current.progress.completed).toBe(1)
    })
    expect(calls).toHaveLength(1)

    act(() => {
      result.current.resume()
    })

    await waitForFetchCalls(calls, 2)
    expect(result.current.items.map((item) => item.status)).toEqual([
      'done',
      'processing',
      'pending',
    ])
  })

  it('cancel aborts in-flight requests and stops pending work', async () => {
    const { calls } = installFetchMock()
    const files = makeFiles(4)
    const { result } = renderHook(() => useBatch({ concurrency: 2 }))

    act(() => {
      result.current.start(files, APP_DATA)
    })
    await waitForFetchCalls(calls, 2)

    act(() => {
      result.current.cancel()
    })

    expect(calls[0]?.signal.aborted).toBe(true)
    expect(calls[1]?.signal.aborted).toBe(true)
    await waitFor(() => {
      expect(result.current.running).toBe(false)
    })
    expect(result.current.canceled).toBe(true)
    expect(result.current.items.map((item) => item.status)).toEqual([
      'error',
      'error',
      'error',
      'error',
    ])
    expect(calls).toHaveLength(2)
  })

  it('records resize failures and continues with the next queued item', async () => {
    vi.mocked(resizeToJpeg)
      .mockRejectedValueOnce(new Error('decode failed'))
      .mockResolvedValueOnce({
        base64: 'base64-second',
        mediaType: 'image/jpeg',
        byteLength: 100,
      })
    const { calls } = installFetchMock()
    const files = makeFiles(2)
    const { result } = renderHook(() => useBatch({ concurrency: 1 }))

    act(() => {
      result.current.start(files, APP_DATA)
    })

    await waitForFetchCalls(calls, 1)
    expect(result.current.items[0]?.status).toBe('error')
    expect(result.current.items[0]?.error).toBe('Failed to process image.')
    expect(result.current.items[1]?.status).toBe('processing')
    expect(result.current.progress).toEqual({ completed: 1, total: 2 })
  })

  it('records server error messages per item', async () => {
    const { calls } = installFetchMock()
    const files = makeFiles(1)
    const { result } = renderHook(() => useBatch())

    act(() => {
      result.current.start(files, APP_DATA)
    })
    await waitForFetchCalls(calls, 1)

    act(() => {
      calls[0]?.resolve(
        new Response(JSON.stringify({ error: 'Image is too large.' }), {
          status: 413,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    })

    await waitFor(() => {
      expect(result.current.items[0]?.status).toBe('error')
    })
    expect(result.current.items[0]?.error).toBe('Image is too large.')
    expect(result.current.progress).toEqual({ completed: 1, total: 1 })
  })
})
