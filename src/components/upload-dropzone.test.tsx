import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import UploadDropzone from './upload-dropzone'

function makeFile(name: string, type: string, sizeBytes = 1024): File {
  const content = new Uint8Array(sizeBytes).fill(0)
  return new File([content], name, { type })
}

function uploadFile(file: File) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement
  // fireEvent.change is the reliable way to set files on a hidden input in jsdom
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  fireEvent.change(input)
}

describe('UploadDropzone', () => {
  it('renders the instruction text', () => {
    render(<UploadDropzone onFileSelected={vi.fn()} />)
    expect(screen.getByText('Drag & drop a label image, or click to browse')).toBeInTheDocument()
  })

  it('shows an error and does not call onFileSelected for a non-image file', () => {
    const onFileSelected = vi.fn()
    render(<UploadDropzone onFileSelected={onFileSelected} />)

    uploadFile(makeFile('doc.pdf', 'application/pdf'))

    expect(onFileSelected).not.toHaveBeenCalled()
    expect(screen.getByText(/Unsupported file type/i)).toBeInTheDocument()
  })

  it('calls onFileSelected with the file for a valid JPEG image', () => {
    const onFileSelected = vi.fn()
    render(<UploadDropzone onFileSelected={onFileSelected} />)

    const jpeg = makeFile('label.jpg', 'image/jpeg', 500 * 1024)
    uploadFile(jpeg)

    expect(onFileSelected).toHaveBeenCalledOnce()
    expect(onFileSelected).toHaveBeenCalledWith(jpeg)
    expect(screen.getByText(/Selected: label\.jpg/)).toBeInTheDocument()
  })

  it('shows an error for a file exceeding 3 MB', () => {
    const onFileSelected = vi.fn()
    render(<UploadDropzone onFileSelected={onFileSelected} />)

    uploadFile(makeFile('big.png', 'image/png', 4 * 1024 * 1024))

    expect(onFileSelected).not.toHaveBeenCalled()
    expect(screen.getByText(/too large/i)).toBeInTheDocument()
  })

  it('disabled prop sets aria-disabled and the drop area has tabIndex -1', () => {
    render(<UploadDropzone onFileSelected={vi.fn()} disabled />)

    const dropArea = screen.getByRole('button')
    expect(dropArea).toHaveAttribute('aria-disabled', 'true')
    expect(dropArea).toHaveAttribute('tabindex', '-1')
  })

  it('accepts PNG and WebP file types', () => {
    const onFileSelected = vi.fn()
    render(<UploadDropzone onFileSelected={onFileSelected} />)

    uploadFile(makeFile('label.png', 'image/png'))
    expect(onFileSelected).toHaveBeenCalledWith(expect.objectContaining({ name: 'label.png' }))

    onFileSelected.mockClear()
    uploadFile(makeFile('label.webp', 'image/webp'))
    expect(onFileSelected).toHaveBeenCalledWith(expect.objectContaining({ name: 'label.webp' }))
  })

  it('non-disabled drop area has tabIndex 0 (keyboard accessible)', () => {
    render(<UploadDropzone onFileSelected={vi.fn()} />)
    expect(screen.getByRole('button')).toHaveAttribute('tabindex', '0')
  })

  it('disabled prevents file selection via input', async () => {
    const user = userEvent.setup()
    const onFileSelected = vi.fn()
    render(<UploadDropzone onFileSelected={onFileSelected} disabled />)

    // Clicking the disabled drop area should not call onFileSelected
    await user.click(screen.getByRole('button'))
    expect(onFileSelected).not.toHaveBeenCalled()
  })
})
