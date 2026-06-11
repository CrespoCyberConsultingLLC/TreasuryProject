import { describe, expect, it } from 'vitest'
import {
  isJsonContentType,
  parseMediaType,
  sniffImageType,
  withinByteCap,
  MAX_IMAGE_BYTES,
} from './guards'

describe('parseMediaType', () => {
  it('strips charset parameters and lowercases', () => {
    expect(parseMediaType('application/json; charset=utf-8')).toBe('application/json')
    expect(parseMediaType('APPLICATION/JSON')).toBe('application/json')
  })

  it('returns null for missing/empty headers', () => {
    expect(parseMediaType(undefined)).toBeNull()
    expect(parseMediaType('')).toBeNull()
  })
})

describe('isJsonContentType', () => {
  it('accepts application/json with a charset', () => {
    expect(isJsonContentType('application/json; charset=utf-8')).toBe(true)
  })

  it('rejects non-json types', () => {
    expect(isJsonContentType('text/plain')).toBe(false)
    expect(isJsonContentType(undefined)).toBe(false)
  })
})

describe('sniffImageType', () => {
  it('detects JPEG', () => {
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0x00]))).toBe('image/jpeg')
  })

  it('detects PNG', () => {
    expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
      'image/png',
    )
  })

  it('detects WebP', () => {
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])
    expect(sniffImageType(webp)).toBe('image/webp')
  })

  it('rejects SVG and other payloads', () => {
    // "<svg" — must never be treated as a valid image.
    expect(sniffImageType(new Uint8Array([0x3c, 0x73, 0x76, 0x67]))).toBeNull()
    expect(sniffImageType(new Uint8Array([0x47, 0x49, 0x46, 0x38]))).toBeNull() // GIF
  })
})

describe('withinByteCap', () => {
  it('accepts in-range sizes and rejects empty/oversized', () => {
    expect(withinByteCap(1000)).toBe(true)
    expect(withinByteCap(0)).toBe(false)
    expect(withinByteCap(MAX_IMAGE_BYTES + 1)).toBe(false)
  })
})
