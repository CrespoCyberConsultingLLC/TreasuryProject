import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import type { ApplicationData, VerifyResult } from './types/label'

// Mock the useVerify hook so we control its return values
vi.mock('./hooks/use-verify', () => {
  return {
    useVerify: vi.fn(),
  }
})

// Mock resizeToJpeg so UploadDropzone → file selection works without canvas
vi.mock('./lib/image/resize', () => ({
  resizeToJpeg: vi.fn().mockResolvedValue({
    base64: 'abc123',
    mediaType: 'image/jpeg',
    byteLength: 100,
  }),
}))

import { useVerify } from './hooks/use-verify'

const mockUseVerify = vi.mocked(useVerify)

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

async function fillAndSubmitForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Brand Name'), 'Blackwood Reserve')
  await user.type(screen.getByLabelText('Class/Type'), 'Straight Bourbon Whiskey')
  await user.clear(screen.getByLabelText('ABV (%)'))
  await user.type(screen.getByLabelText('ABV (%)'), '45')
  await user.type(screen.getByLabelText('Net Contents'), '750 mL')
  await user.selectOptions(screen.getByLabelText('Commodity'), 'spirits')
  await user.click(screen.getByRole('button', { name: 'Verify Label' }))
}

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the form initially', () => {
    makeVerifyHook()
    render(<App />)

    expect(screen.getByText('LabelCheck')).toBeInTheDocument()
    expect(screen.getByLabelText('Brand Name')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Verify Label' })).toBeInTheDocument()
  })

  it('shows the upload step after form submit', async () => {
    const user = userEvent.setup()
    makeVerifyHook()
    render(<App />)

    await fillAndSubmitForm(user)

    expect(screen.getByText('Step 2 of 3: Upload label image')).toBeInTheDocument()
    expect(screen.getByText('Drag & drop a label image, or click to browse')).toBeInTheDocument()
    // App data summary is visible
    expect(screen.getByText(/Blackwood Reserve/)).toBeInTheDocument()
  })

  it('shows results after verification completes successfully', async () => {
    const user = userEvent.setup()

    // First render: loading=false, no result yet
    let verifyResolve!: () => void
    const verifyFn = vi.fn().mockImplementation(() => {
      return new Promise<void>((resolve) => {
        verifyResolve = resolve
      })
    }) as unknown as (appData: ApplicationData, file: File) => Promise<void>

    makeVerifyHook({ verify: verifyFn })
    const { rerender } = render(<App />)

    await fillAndSubmitForm(user)

    // Simulate file selection via the hidden input
    const input = screen.getByRole('button', {
      name: /upload label image/i,
    })
    expect(input).toBeInTheDocument()

    // Upload a file by clicking the dropzone area
    const file = new File(['data'], 'label.jpg', { type: 'image/jpeg' })
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(fileInput, file)

    // Now resolve the verify promise and re-render with result
    verifyResolve()
    await waitFor(() => expect(verifyFn).toHaveBeenCalledOnce())

    // Re-render hook returning result
    makeVerifyHook({
      result: SAMPLE_RESULT,
      verify: verifyFn as unknown as (appData: ApplicationData, file: File) => Promise<void>,
    })
    rerender(<App />)

    await waitFor(() => {
      expect(screen.getByText('Step 3 of 3: Results')).toBeInTheDocument()
    })
    expect(screen.getByText('✓ All fields verified')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Verify another label' })).toBeInTheDocument()
  })

  it('"Verify another label" resets to form', async () => {
    const user = userEvent.setup()
    const resetFn = vi.fn() as unknown as () => void

    // Hook returns result immediately so the app shows results step as soon
    // as a file is selected (verify() resolves instantly with result set).
    makeVerifyHook({ result: SAMPLE_RESULT, reset: resetFn })
    render(<App />)

    // Submit the form — since hook already has result, displayStep → results
    await fillAndSubmitForm(user)

    await waitFor(() => {
      expect(screen.getByText('Step 3 of 3: Results')).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: 'Verify another label' })).toBeInTheDocument()

    // After clicking "Verify another", reset() is called and app goes to form
    await user.click(screen.getByRole('button', { name: 'Verify another label' }))

    expect(resetFn).toHaveBeenCalledOnce()
    // App navigates back to form step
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

    await waitFor(() => {
      expect(
        screen.getByText('Could not reach the server. Check your connection.'),
      ).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
