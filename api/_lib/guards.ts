/**
 * Request guards for /api/verify. Client checks are UX; these are the security boundary
 * (ADR-0005). Full rate-limiting + structured rejection logs are hardened in Sprint 2;
 * the content-type, byte-cap, and magic-byte primitives below are pure and unit-tested now.
 */

/** Default decoded-image byte cap. base64 inflates ~33%, so this keeps the encoded
 *  JSON body under Vercel's 4.5 MB platform limit. */
export const MAX_IMAGE_BYTES = 3_000_000

/** Allowed image media types — JPEG/PNG/WebP only. SVG and everything else is rejected. */
export type AllowedImageType = 'image/jpeg' | 'image/png' | 'image/webp'

/**
 * Parse the bare media type from a Content-Type header, lowercased, params stripped.
 * Returns null when the header is absent or empty.
 */
export function parseMediaType(header: string | undefined): string | null {
  if (!header) return null
  const semi = header.indexOf(';')
  const bare = (semi === -1 ? header : header.slice(0, semi)).trim().toLowerCase()
  return bare.length > 0 ? bare : null
}

/** True when the request declares JSON (charset parameters allowed). */
export function isJsonContentType(header: string | undefined): boolean {
  return parseMediaType(header) === 'application/json'
}

/**
 * Sniff the real image type from leading bytes. Does not trust any declared type.
 * Returns null for anything that is not JPEG/PNG/WebP (e.g. SVG, GIF, polyglots).
 */
export function sniffImageType(bytes: Uint8Array): AllowedImageType | null {
  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (bytes.length >= 8 && png.every((b, i) => bytes[i] === b)) {
    return 'image/png'
  }
  // WebP: "RIFF" .... "WEBP"
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp'
  }
  return null
}

/** True when decoded image bytes are within the configured cap. */
export function withinByteCap(byteLength: number, cap: number = MAX_IMAGE_BYTES): boolean {
  return byteLength > 0 && byteLength <= cap
}
