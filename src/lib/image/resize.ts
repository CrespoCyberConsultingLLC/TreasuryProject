/**
 * Browser-only canvas resize + re-encode (ADR-0005). Implemented in S3.
 *
 * Re-encodes uploads to JPEG at ≤1568px (q≈85) before upload — a performance control
 * (≈1,500 image tokens) and a security control (canvas re-encode strips EXIF/polyglot
 * payloads). Client magic-byte sniff rejects anything but JPEG/PNG/WebP (reject SVG).
 * The server re-validates independently — client checks are UX, not the security boundary.
 */

export interface ResizeResult {
  /** Re-encoded JPEG as a base64 string (no data: prefix). */
  base64: string
  mediaType: 'image/jpeg'
  byteLength: number
}

export const MAX_DIMENSION = 1568
export const JPEG_QUALITY = 0.85

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export async function resizeToJpeg(file: File): Promise<ResizeResult> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error(`Unsupported image type: ${file.type}. Allowed: jpeg, png, webp.`)
  }

  const objectUrl = URL.createObjectURL(file)

  try {
    const img = await loadImage(objectUrl)

    const { width, height } = scaleDimensions(img.naturalWidth, img.naturalHeight)

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Failed to get 2D canvas context')
    }
    ctx.drawImage(img, 0, 0, width, height)

    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY)
    const prefix = 'data:image/jpeg;base64,'
    const base64 = dataUrl.slice(prefix.length)
    const byteLength = Math.floor((base64.length * 3) / 4) - countPadding(base64)

    return { base64, mediaType: 'image/jpeg', byteLength }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = src
  })
}

function scaleDimensions(w: number, h: number): { width: number; height: number } {
  const longest = Math.max(w, h)
  if (longest <= MAX_DIMENSION) {
    return { width: w, height: h }
  }
  const scale = MAX_DIMENSION / longest
  return { width: Math.round(w * scale), height: Math.round(h * scale) }
}

function countPadding(base64: string): number {
  let padding = 0
  if (base64.at(-1) === '=') padding++
  if (base64.at(-2) === '=') padding++
  return padding
}
