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

export async function resizeToJpeg(_file: File): Promise<ResizeResult> {
  throw new Error('TODO(S3): implement browser canvas resize')
}
