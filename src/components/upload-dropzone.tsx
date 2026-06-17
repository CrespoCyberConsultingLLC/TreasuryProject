/**
 * Drag-and-drop / click-to-browse image upload with client-side validation.
 *
 * Client checks (type + 3 MB cap) are UX — the server re-validates independently
 * via guards.ts (the actual security boundary).
 */
import { useRef, useState } from 'react'

export interface UploadDropzoneProps {
  onFileSelected: (file: File) => void
  disabled?: boolean
}

/** Must stay in sync with MAX_IMAGE_BYTES in api/_lib/guards.ts. */
const MAX_BYTES = 3 * 1024 * 1024 // 3 MB
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export default function UploadDropzone({ onFileSelected, disabled }: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [selectedName, setSelectedName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function validate(file: File): string | null {
    if (!ALLOWED_TYPES.has(file.type)) {
      return `Unsupported file type "${file.type}". Please upload a JPEG, PNG, or WebP image.`
    }
    if (file.size > MAX_BYTES) {
      return `File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum allowed size is 3 MB.`
    }
    return null
  }

  function handleFile(file: File) {
    const validationError = validate(file)
    if (validationError) {
      setError(validationError)
      setSelectedName(null)
      return
    }
    setError(null)
    setSelectedName(file.name)
    onFileSelected(file)
  }

  function handleClick() {
    if (!disabled) {
      inputRef.current?.click()
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      inputRef.current?.click()
    }
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault()
    if (disabled) return
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  function handleDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault()
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    // Reset so the same file can be re-selected
    e.target.value = ''
  }

  const areaClasses = [
    'border-2 border-dashed border-gray-400 rounded-lg p-5 text-center cursor-pointer',
    'min-h-[200px] flex flex-col items-center justify-center',
    disabled ? 'opacity-50 cursor-not-allowed' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        aria-label="Upload label image"
        className={areaClasses}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          disabled={disabled}
          onChange={handleChange}
          aria-hidden="true"
          tabIndex={-1}
        />
        <p>Drag &amp; drop a label image, or click to browse</p>
        {selectedName && <p className="mt-2 text-sm text-gray-600">Selected: {selectedName}</p>}
      </div>
      {error && <p className="text-fail mt-2">{error}</p>}
    </div>
  )
}
