import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import type { ApplicationData, VerifyResult } from './types/label'
import type { BatchItem, UseBatchReturn } from './hooks/use-batch'

vi.mock('./hooks/use-verify', () => {
  return {
    useVerify: vi.fn(),
  }
})

vi.mock('./hooks/use-batch', () => {
  return {
    useBatch: vi.fn(),
  }
})

vi.mock('./lib/export/csv', () => {
  return {
    exportBatchResultsCsv: vi.fn(),
    downloadCsv: vi.fn(),
  }
})

vi.mock('./lib/image/resize', () => ({
  resizeToJpeg: vi.fn().mockResolvedValue({
    base64: 'abc123',
    mediaType: 'image/jpeg',
    byteLength: 100,
  }),
}))

import { useVerify } from './hooks/use-verify'
import { useBatch } from './hooks/use-batch'
import { downloadCsv, exportBatchResultsCsv } from './lib/export/csv'

const mockUseVerify = vi.mocked(useVerify)
const mockUseBatch = vi.mocked(useBatch)
const mockExportBatchResultsCsv = vi.mocked(exportBatchResultsCsv)
const mockDownloadCsv = vi.mocked(downloadCsv)

const SAMPLE_RESULT: VerifyResult = {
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

const REVIEW_RESULT: VerifyResult = {
  ...SAMPLE_RESULT,
  overall: 'NEEDS_REVIEW',
  timings: { extractMs: 150, compareMs: 12, totalMs: 162 },
}

function makeVerifyHook({
  result = null,
  error = null,
  loading = false,
  verify = vi.fn() as unknown as (appData: ApplicationData, file: File) => Promise<void>,
  reset = vi.fn() as unknown as () => void,
}: Partial<{
  result: VerifyResult | null
  error: string | null
  loading: boolean
  verify: (appData: ApplicationData, file: File) => Promise<void>
  reset: () => void
}> = {}) {
  mockUseVerify.mockReturnValue({ verify, result, error, loading, reset })
}

function makeBatchHook(overrides: Partial<UseBatchReturn> = {}) {
  const hook: UseBatchReturn = {
    items: [],
    progress: { completed: 0, total: 0 },
    running: false,
    paused: false,
    canceled: false,
    start: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    cancel: vi.fn(),
    reset: vi.fn(),
    ...overrides,
  }

  mockUseBatch.mockReturnValue(hook)
  return hook
}

async function fillAndSubmitForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Brand Name'), 'Blackwood Reserve')
  await user.type(screen.getByLabelText('Class/Type'), 'Straight Bourbon Whiskey')
  await user.clear(screen.getByLabelText('ABV (%)'))
  await user.type(screen.getByLabelText('ABV (%)'), '45')
  await user.type(screen.getByLabelText('Net Contents'), '750 mL')
  await user.selectOptions(screen.getByLabelText('Commodity'), 'spirits')
  await user.click(screen.getByRole('button', { name: 'Verify Label' }))
}

async function chooseSingleMode(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Verify single label' }))
}

async function chooseBatchMode(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Verify batch (multiple labels)' }))
}

function makeFile(name: string) {
  return new File(['image-data'], name, { type: 'image/jpeg' })
}

function makeBatchItem(
  name: string,
  status: BatchItem['status'],
  result: VerifyResult | null = null,
): BatchItem {
  return {
    id: `batch-${name}`,
    file: makeFile(name),
    status,
    result,
    error: null,
  }
}

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockExportBatchResultsCsv.mockReturnValue('csv-output')
    makeVerifyHook()
    makeBatchHook()
  })

  it('renders the form initially', () => {
    render(<App />)

    expect(screen.getByText('LabelCheck')).toBeInTheDocument()
    expect(screen.getByLabelText('Brand Name')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Verify Label' })).toBeInTheDocument()
  })

  it('shows a mode selector after form submit', async () => {
    const user = userEvent.setup()
    render(<App />)

    await fillAndSubmitForm(user)

    expect(screen.getByText('Step 2 of 4: Choose verification mode')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Verify single label' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Verify batch (multiple labels)' }),
    ).toBeInTheDocument()
  })

  it('keeps the single-label upload flow behind single mode', async () => {
    const user = userEvent.setup()
    render(<App />)

    await fillAndSubmitForm(user)
    await chooseSingleMode(user)

    expect(screen.getByText('Step 3 of 4: Upload label image')).toBeInTheDocument()
    expect(screen.getByText('Drag & drop a label image, or click to browse')).toBeInTheDocument()
    expect(screen.getByText(/Blackwood Reserve/)).toBeInTheDocument()
  })

  it('shows results after verification completes successfully', async () => {
    const user = userEvent.setup()
    let verifyResolve!: () => void
    const verifyFn = vi.fn().mockImplementation(() => {
      return new Promise<void>((resolve) => {
        verifyResolve = resolve
      })
    }) as unknown as (appData: ApplicationData, file: File) => Promise<void>

    makeVerifyHook({ verify: verifyFn })
    const { rerender } = render(<App />)

    await fillAndSubmitForm(user)
    await chooseSingleMode(user)

    expect(screen.getByRole('button', { name: /upload label image/i })).toBeInTheDocument()

    const file = makeFile('label.jpg')
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(fileInput, file)

    verifyResolve()
    await waitFor(() => expect(verifyFn).toHaveBeenCalledOnce())

    makeVerifyHook({
      result: SAMPLE_RESULT,
      verify: verifyFn as unknown as (appData: ApplicationData, file: File) => Promise<void>,
    })
    rerender(<App />)

    await waitFor(() => {
      expect(screen.getByText('Step 4 of 4: Results')).toBeInTheDocument()
    })
    expect(screen.getByText(/All fields verified/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Verify another label' })).toBeInTheDocument()
  })

  it('"Verify another label" resets to form', async () => {
    const user = userEvent.setup()
    const resetFn = vi.fn() as unknown as () => void

    makeVerifyHook({ result: SAMPLE_RESULT, reset: resetFn })
    render(<App />)

    await fillAndSubmitForm(user)
    await chooseSingleMode(user)

    await waitFor(() => {
      expect(screen.getByText('Step 4 of 4: Results')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Verify another label' }))

    expect(resetFn).toHaveBeenCalledOnce()
    expect(screen.getByLabelText('Brand Name')).toBeInTheDocument()
  })

  it('shows error message when verification fails', async () => {
    const user = userEvent.setup()
    const verifyFn = vi.fn() as unknown as (appData: ApplicationData, file: File) => Promise<void>

    makeVerifyHook({
      error: 'Could not reach the server. Check your connection.',
      verify: verifyFn,
    })
    render(<App />)

    await fillAndSubmitForm(user)
    await chooseSingleMode(user)

    await waitFor(() => {
      expect(
        screen.getByText('Could not reach the server. Check your connection.'),
      ).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('opens batch mode with a multi-file picker after the mode selector', async () => {
    const user = userEvent.setup()
    render(<App />)

    await fillAndSubmitForm(user)
    await chooseBatchMode(user)

    expect(screen.getByText('Step 3 of 4: Select label images')).toBeInTheDocument()
    const input = screen.getByLabelText('Batch label images')
    expect(input).toHaveAttribute('multiple')
    expect(screen.getByRole('button', { name: 'Start batch' })).toBeDisabled()
  })

  it('starts a batch with all selected files and the submitted application data', async () => {
    const user = userEvent.setup()
    const start = vi.fn()
    makeBatchHook({ start })
    render(<App />)

    await fillAndSubmitForm(user)
    await chooseBatchMode(user)
    const files = [makeFile('front.jpg'), makeFile('back.jpg')]
    await user.upload(screen.getByLabelText('Batch label images'), files)

    expect(screen.getByText('front.jpg')).toBeInTheDocument()
    expect(screen.getByText('back.jpg')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Start batch' }))

    expect(start).toHaveBeenCalledWith(
      files,
      expect.objectContaining({
        brand_name: 'Blackwood Reserve',
        class_type: 'Straight Bourbon Whiskey',
        abv: 45,
        net_contents: '750 mL',
        commodity: 'spirits',
      }),
    )
  })

  it('renders batch progress and wires pause, resume, and cancel controls', async () => {
    const user = userEvent.setup()
    const pause = vi.fn()
    const resume = vi.fn()
    const cancel = vi.fn()
    const { rerender } = render(<App />)

    await fillAndSubmitForm(user)
    await chooseBatchMode(user)
    await user.upload(screen.getByLabelText('Batch label images'), [makeFile('front.jpg')])
    await user.click(screen.getByRole('button', { name: 'Start batch' }))

    makeBatchHook({
      items: [makeBatchItem('front.jpg', 'processing')],
      progress: { completed: 0, total: 1 },
      running: true,
      paused: false,
      pause,
      resume,
      cancel,
    })
    rerender(<App />)

    expect(screen.getByText('Batch progress')).toBeInTheDocument()
    expect(screen.getByText('front.jpg')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Pause batch' }))
    expect(pause).toHaveBeenCalledOnce()

    makeBatchHook({
      items: [makeBatchItem('front.jpg', 'processing')],
      progress: { completed: 0, total: 1 },
      running: true,
      paused: true,
      pause,
      resume,
      cancel,
    })
    rerender(<App />)

    await user.click(screen.getByRole('button', { name: 'Resume batch' }))
    await user.click(screen.getByRole('button', { name: 'Cancel batch' }))

    expect(resume).toHaveBeenCalledOnce()
    expect(cancel).toHaveBeenCalledOnce()
  })

  it('shows a batch completion summary and downloads CSV for finished results', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<App />)

    await fillAndSubmitForm(user)
    await chooseBatchMode(user)
    await user.upload(screen.getByLabelText('Batch label images'), [
      makeFile('front.jpg'),
      makeFile('back.jpg'),
    ])
    await user.click(screen.getByRole('button', { name: 'Start batch' }))

    makeBatchHook({
      items: [
        makeBatchItem('front.jpg', 'done', SAMPLE_RESULT),
        makeBatchItem('back.jpg', 'done', REVIEW_RESULT),
      ],
      progress: { completed: 2, total: 2 },
      running: false,
    })
    rerender(<App />)

    expect(screen.getByText('Batch complete')).toBeInTheDocument()
    expect(screen.getByText('2 labels processed')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Download CSV' }))

    expect(mockExportBatchResultsCsv).toHaveBeenCalledWith([
      { fileName: 'front.jpg', result: SAMPLE_RESULT },
      { fileName: 'back.jpg', result: REVIEW_RESULT },
    ])
    expect(mockDownloadCsv).toHaveBeenCalledWith('csv-output')
  })

  it('start over resets batch, single verification, selected files, and application data', async () => {
    const user = userEvent.setup()
    const singleReset = vi.fn()
    const batchReset = vi.fn()
    makeVerifyHook({ reset: singleReset })
    makeBatchHook({
      items: [makeBatchItem('front.jpg', 'done', SAMPLE_RESULT)],
      progress: { completed: 1, total: 1 },
      running: false,
      reset: batchReset,
    })
    render(<App />)

    await fillAndSubmitForm(user)
    await chooseBatchMode(user)
    await user.upload(screen.getByLabelText('Batch label images'), [makeFile('front.jpg')])
    await user.click(screen.getByRole('button', { name: 'Start batch' }))

    expect(screen.getByText('Batch complete')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Start over' }))

    expect(singleReset).toHaveBeenCalledOnce()
    expect(batchReset).toHaveBeenCalledOnce()
    expect(screen.getByLabelText('Brand Name')).toBeInTheDocument()
    expect(screen.queryByText('front.jpg')).not.toBeInTheDocument()
  })
})
