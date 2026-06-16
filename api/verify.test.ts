import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import handler from './verify'

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

vi.mock('./_lib/extract', () => ({
  extractLabel: vi.fn(),
}))

vi.mock('./_lib/anthropic', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./_lib/anthropic')>()
  return {
    ...actual,
    resolveConfig: vi.fn(() => ({
      apiKey: 'test-key',
      model: 'claude-haiku-test',
      retryModel: 'claude-sonnet-test',
      retryEnabled: false,
      maxTokens: 512,
    })),
  }
})

import { extractLabel } from './_lib/extract'

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

/**
 * Minimal valid JPEG header bytes: FF D8 FF E0 <JFIF APP0 marker>
 * This is enough for sniffImageType to recognise JPEG (checks first 3 bytes).
 */
const JPEG_BYTES = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
])
const VALID_IMAGE_BASE64 = JPEG_BYTES.toString('base64')

const VALID_APPLICATION = {
  brand_name: 'Jack Daniels',
  class_type: 'Tennessee Whiskey',
  abv: 40,
  net_contents: '750 mL',
  commodity: 'spirits' as const,
}

const FIXED_EXTRACTED_LABEL = {
  brand_name: { value: 'Jack Daniels', confidence: 'high' as const },
  class_type: { value: 'Tennessee Whiskey', confidence: 'high' as const },
  abv_statement: { value: '40% Alc. Vol.', confidence: 'high' as const },
  net_contents: { value: '750 mL', confidence: 'high' as const },
  government_warning: {
    value:
      'GOVERNMENT WARNING: (1) According to the Surgeon General, women should not drink alcoholic beverages during pregnancy because of the risk of birth defects. (2) Consumption of alcoholic beverages impairs your ability to drive a car or operate machinery, and may cause health problems.',
    confidence: 'high' as const,
    prefix_all_caps: true,
    appears_bold: false,
  },
}

function mockReq(overrides: Record<string, unknown> = {}): VercelRequest {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: {
      application: VALID_APPLICATION,
      image: VALID_IMAGE_BASE64,
      media_type: 'image/jpeg',
    },
    ...overrides,
  } as unknown as VercelRequest
}

function mockRes(): VercelResponse & { _status: number; _json: unknown } {
  const res = { _status: 0, _json: null as unknown } as Record<string, unknown> & {
    _status: number
    _json: unknown
  }
  res['status'] = (code: number) => {
    res._status = code
    return res
  }
  res['json'] = (data: unknown) => {
    res._json = data
    return res
  }
  res['setHeader'] = () => res
  return res as unknown as VercelResponse & { _status: number; _json: unknown }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('GET /api/verify — health check', () => {
  it('returns 200 with status ok', async () => {
    const req = { method: 'GET', headers: {} } as unknown as VercelRequest
    const res = mockRes()
    await handler(req, res)
    expect(res._status).toBe(200)
    expect((res._json as Record<string, unknown>)['status']).toBe('ok')
    expect((res._json as Record<string, unknown>)['service']).toBe('labelcheck')
  })
})

describe('POST /api/verify — success path', () => {
  beforeEach(() => {
    vi.mocked(extractLabel).mockResolvedValue({
      label: FIXED_EXTRACTED_LABEL,
      usedRetryModel: false,
    })
  })

  it('returns 200 with VerifyResult shape', async () => {
    const req = mockReq()
    const res = mockRes()
    await handler(req, res)
    expect(res._status).toBe(200)
    const body = res._json as Record<string, unknown>
    expect(Array.isArray(body['verdicts'])).toBe(true)
    expect(body['overall']).toBeDefined()
    expect(body['timings']).toBeDefined()
    expect(body['usedRetryModel']).toBeDefined()
  })

  it('response includes verdicts array with field entries', async () => {
    const req = mockReq()
    const res = mockRes()
    await handler(req, res)
    const body = res._json as Record<string, unknown>
    const verdicts = body['verdicts'] as Array<Record<string, unknown>>
    expect(verdicts.length).toBeGreaterThan(0)
    const fields = verdicts.map((v) => v['field'])
    expect(fields).toContain('brand_name')
    expect(fields).toContain('class_type')
  })

  it('response includes timings with numeric values', async () => {
    const req = mockReq()
    const res = mockRes()
    await handler(req, res)
    const body = res._json as Record<string, unknown>
    const timings = body['timings'] as Record<string, unknown>
    expect(typeof timings['extractMs']).toBe('number')
    expect(typeof timings['compareMs']).toBe('number')
    expect(typeof timings['totalMs']).toBe('number')
  })

  it('response includes usedRetryModel field', async () => {
    const req = mockReq()
    const res = mockRes()
    await handler(req, res)
    const body = res._json as Record<string, unknown>
    expect(typeof body['usedRetryModel']).toBe('boolean')
  })

  it('usedRetryModel reflects extractor result', async () => {
    vi.mocked(extractLabel).mockResolvedValue({
      label: FIXED_EXTRACTED_LABEL,
      usedRetryModel: true,
    })
    const req = mockReq()
    const res = mockRes()
    await handler(req, res)
    expect((res._json as Record<string, unknown>)['usedRetryModel']).toBe(true)
  })
})

describe('POST /api/verify — guard rejections', () => {
  it('returns 415 when Content-Type is not JSON', async () => {
    const req = mockReq({ headers: { 'content-type': 'multipart/form-data' } })
    const res = mockRes()
    await handler(req, res)
    expect(res._status).toBe(415)
    expect((res._json as Record<string, unknown>)['error']).toBe('unsupported_media_type')
  })

  it('returns 400 when body is missing application field', async () => {
    const req = mockReq({
      body: { image: VALID_IMAGE_BASE64, media_type: 'image/jpeg' },
    })
    const res = mockRes()
    await handler(req, res)
    expect(res._status).toBe(400)
    expect((res._json as Record<string, unknown>)['error']).toBe('bad_request')
  })

  it('returns 415 when image bytes are not a recognised image type (e.g. SVG)', async () => {
    // Base64 of "<svg" — magic bytes that sniffImageType rejects
    const svgBase64 = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64')
    const req = mockReq({
      body: { application: VALID_APPLICATION, image: svgBase64, media_type: 'image/svg+xml' },
    })
    const res = mockRes()
    await handler(req, res)
    expect(res._status).toBe(415)
    expect((res._json as Record<string, unknown>)['error']).toBe('unsupported_media_type')
  })

  it('returns 413 when decoded image exceeds the 3 MB byte cap', async () => {
    // Create a buffer >3 MB that starts with JPEG magic bytes
    const oversized = Buffer.alloc(3_100_000, 0x00)
    oversized[0] = 0xff
    oversized[1] = 0xd8
    oversized[2] = 0xff
    const req = mockReq({
      body: {
        application: VALID_APPLICATION,
        image: oversized.toString('base64'),
        media_type: 'image/jpeg',
      },
    })
    const res = mockRes()
    await handler(req, res)
    expect(res._status).toBe(413)
    expect((res._json as Record<string, unknown>)['error']).toBe('image_too_large')
  })

  it('returns 422 when extractLabel throws', async () => {
    vi.mocked(extractLabel).mockRejectedValue(new Error('Claude unavailable'))
    const req = mockReq()
    const res = mockRes()
    await handler(req, res)
    expect(res._status).toBe(422)
    expect((res._json as Record<string, unknown>)['error']).toBe('extraction_failed')
  })
})

describe('Non-POST/GET methods', () => {
  it('returns 405 for PUT', async () => {
    const req = { method: 'PUT', headers: {} } as unknown as VercelRequest
    const res = mockRes()
    await handler(req, res)
    expect(res._status).toBe(405)
    expect((res._json as Record<string, unknown>)['error']).toBe('method_not_allowed')
  })

  it('returns 405 for DELETE', async () => {
    const req = { method: 'DELETE', headers: {} } as unknown as VercelRequest
    const res = mockRes()
    await handler(req, res)
    expect(res._status).toBe(405)
    expect((res._json as Record<string, unknown>)['error']).toBe('method_not_allowed')
  })
})

// ---------------------------------------------------------------------------
// Contract: end-to-end scenarios
// ---------------------------------------------------------------------------

import { GOVERNMENT_WARNING } from '../src/lib/comparator/constants'
import type { ExtractedLabel, FieldVerdict } from '../src/types/label'

/** Full warning fixture matching the canonical GOVERNMENT_WARNING string.
 *  appears_bold must be true — boldUncertain = (appearsBold !== true), so false → NEEDS_REVIEW. */
const PERFECT_WARNING: ExtractedLabel['government_warning'] = {
  value: GOVERNMENT_WARNING,
  confidence: 'high',
  prefix_all_caps: true,
  appears_bold: true,
}

/** Spirits application used across multiple contract tests. */
const spiritsApp = {
  brand_name: 'Blackwood Reserve',
  class_type: 'Straight Bourbon Whiskey',
  abv: 45,
  net_contents: '750 mL',
  commodity: 'spirits' as const,
}

/** Wine application for the wine happy-path test. */
const wineApp = {
  brand_name: 'Chateau Blanc',
  class_type: 'Chardonnay',
  abv: 13,
  net_contents: '750 mL',
  commodity: 'wine' as const,
}

/** Malt application for the malt standard-can test. */
const maltApp = {
  brand_name: 'Hoppy Brew',
  class_type: 'Beer',
  abv: 5,
  net_contents: '355 mL',
  commodity: 'malt' as const,
}

describe('contract: end-to-end scenarios', () => {
  // ---- Happy paths -------------------------------------------------------

  it('spirits perfect match — all fields match exactly → overall MATCH, 5 verdicts', async () => {
    const label: ExtractedLabel = {
      brand_name: { value: 'Blackwood Reserve', confidence: 'high' },
      class_type: { value: 'Straight Bourbon Whiskey', confidence: 'high' },
      abv_statement: { value: '45% Alc. Vol.', confidence: 'high' },
      net_contents: { value: '750 mL', confidence: 'high' },
      government_warning: PERFECT_WARNING,
    }
    vi.mocked(extractLabel).mockResolvedValueOnce({ label, usedRetryModel: false })

    const req = mockReq({
      body: { application: spiritsApp, image: VALID_IMAGE_BASE64, media_type: 'image/jpeg' },
    })
    const res = mockRes()
    await handler(req, res)

    expect(res._status).toBe(200)
    const body = res._json as Record<string, unknown>
    expect(body['overall']).toBe('MATCH')
    const verdicts = body['verdicts'] as FieldVerdict[]
    expect(verdicts).toHaveLength(5)
    for (const v of verdicts) {
      expect(v.status).toBe('MATCH')
    }
  })

  it('wine valid fill — wine with 750 mL → overall MATCH', async () => {
    const label: ExtractedLabel = {
      brand_name: { value: 'Chateau Blanc', confidence: 'high' },
      class_type: { value: 'Chardonnay', confidence: 'high' },
      abv_statement: { value: '13% Alc. Vol.', confidence: 'high' },
      net_contents: { value: '750 mL', confidence: 'high' },
      government_warning: PERFECT_WARNING,
    }
    vi.mocked(extractLabel).mockResolvedValueOnce({ label, usedRetryModel: false })

    const req = mockReq({
      body: { application: wineApp, image: VALID_IMAGE_BASE64, media_type: 'image/jpeg' },
    })
    const res = mockRes()
    await handler(req, res)

    expect(res._status).toBe(200)
    expect((res._json as Record<string, unknown>)['overall']).toBe('MATCH')
  })

  it('malt standard can — malt with 355 mL → overall MATCH', async () => {
    const label: ExtractedLabel = {
      brand_name: { value: 'Hoppy Brew', confidence: 'high' },
      class_type: { value: 'Beer', confidence: 'high' },
      abv_statement: { value: '5% Alc. Vol.', confidence: 'high' },
      net_contents: { value: '355 mL', confidence: 'high' },
      government_warning: PERFECT_WARNING,
    }
    vi.mocked(extractLabel).mockResolvedValueOnce({ label, usedRetryModel: false })

    const req = mockReq({
      body: { application: maltApp, image: VALID_IMAGE_BASE64, media_type: 'image/jpeg' },
    })
    const res = mockRes()
    await handler(req, res)

    expect(res._status).toBe(200)
    expect((res._json as Record<string, unknown>)['overall']).toBe('MATCH')
  })

  it('near-miss brand — brand 1 char off → NEEDS_REVIEW on brand, overall NEEDS_REVIEW', async () => {
    // "Blackwood Reserv" is 1 char shorter than "Blackwood Reserve" — within Levenshtein ≤ 2
    const label: ExtractedLabel = {
      brand_name: { value: 'Blackwood Reserv', confidence: 'high' },
      class_type: { value: 'Straight Bourbon Whiskey', confidence: 'high' },
      abv_statement: { value: '45% Alc. Vol.', confidence: 'high' },
      net_contents: { value: '750 mL', confidence: 'high' },
      government_warning: PERFECT_WARNING,
    }
    vi.mocked(extractLabel).mockResolvedValueOnce({ label, usedRetryModel: false })

    const req = mockReq({
      body: { application: spiritsApp, image: VALID_IMAGE_BASE64, media_type: 'image/jpeg' },
    })
    const res = mockRes()
    await handler(req, res)

    expect(res._status).toBe(200)
    const body = res._json as Record<string, unknown>
    expect(body['overall']).toBe('NEEDS_REVIEW')
    const verdicts = body['verdicts'] as FieldVerdict[]
    const brandVerdict = verdicts.find((v) => v.field === 'brand_name')
    expect(brandVerdict?.status).toBe('NEEDS_REVIEW')
  })

  // ---- Guard rejections --------------------------------------------------

  it('non-JSON content-type (text/plain) → 415', async () => {
    const req = mockReq({ headers: { 'content-type': 'text/plain' } })
    const res = mockRes()
    await handler(req, res)

    expect(res._status).toBe(415)
    expect((res._json as Record<string, unknown>)['error']).toBe('unsupported_media_type')
  })

  it('oversized image (>3 MB base64) → 413', async () => {
    const oversized = Buffer.alloc(3_200_000, 0x00)
    oversized[0] = 0xff
    oversized[1] = 0xd8
    oversized[2] = 0xff
    const req = mockReq({
      body: {
        application: spiritsApp,
        image: oversized.toString('base64'),
        media_type: 'image/jpeg',
      },
    })
    const res = mockRes()
    await handler(req, res)

    expect(res._status).toBe(413)
    expect((res._json as Record<string, unknown>)['error']).toBe('image_too_large')
  })

  it('non-image magic bytes (base64 of <svg) → 415 unsupported image', async () => {
    const svgBase64 = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64')
    const req = mockReq({
      body: {
        application: spiritsApp,
        image: svgBase64,
        media_type: 'image/svg+xml',
      },
    })
    const res = mockRes()
    await handler(req, res)

    expect(res._status).toBe(415)
    expect((res._json as Record<string, unknown>)['error']).toBe('unsupported_media_type')
  })

  it('malformed body — missing application field → 400', async () => {
    const req = mockReq({
      body: { image: VALID_IMAGE_BASE64, media_type: 'image/jpeg' },
    })
    const res = mockRes()
    await handler(req, res)

    expect(res._status).toBe(400)
    expect((res._json as Record<string, unknown>)['error']).toBe('bad_request')
  })

  // ---- Extraction edge cases ---------------------------------------------

  it('null field in extraction — brand_name.value is null → brand NEEDS_REVIEW', async () => {
    const label: ExtractedLabel = {
      brand_name: { value: null, confidence: 'high' },
      class_type: { value: 'Straight Bourbon Whiskey', confidence: 'high' },
      abv_statement: { value: '45% Alc. Vol.', confidence: 'high' },
      net_contents: { value: '750 mL', confidence: 'high' },
      government_warning: PERFECT_WARNING,
    }
    vi.mocked(extractLabel).mockResolvedValueOnce({ label, usedRetryModel: false })

    const req = mockReq({
      body: { application: spiritsApp, image: VALID_IMAGE_BASE64, media_type: 'image/jpeg' },
    })
    const res = mockRes()
    await handler(req, res)

    expect(res._status).toBe(200)
    const verdicts = (res._json as Record<string, unknown>)['verdicts'] as FieldVerdict[]
    const brandVerdict = verdicts.find((v) => v.field === 'brand_name')
    expect(brandVerdict?.status).toBe('NEEDS_REVIEW')
    expect(brandVerdict?.extracted).toBe('(unreadable)')
  })

  it('low-confidence extraction — all fields low confidence → all non-warning fields NEEDS_REVIEW', async () => {
    const label: ExtractedLabel = {
      brand_name: { value: 'Blackwood Reserve', confidence: 'low' },
      class_type: { value: 'Straight Bourbon Whiskey', confidence: 'low' },
      abv_statement: { value: '45% Alc. Vol.', confidence: 'low' },
      net_contents: { value: '750 mL', confidence: 'low' },
      government_warning: {
        value: GOVERNMENT_WARNING,
        confidence: 'low',
        prefix_all_caps: true,
        appears_bold: false,
      },
    }
    vi.mocked(extractLabel).mockResolvedValueOnce({ label, usedRetryModel: false })

    const req = mockReq({
      body: { application: spiritsApp, image: VALID_IMAGE_BASE64, media_type: 'image/jpeg' },
    })
    const res = mockRes()
    await handler(req, res)

    expect(res._status).toBe(200)
    const body = res._json as Record<string, unknown>
    expect(body['overall']).toBe('NEEDS_REVIEW')
    const verdicts = body['verdicts'] as FieldVerdict[]
    for (const v of verdicts) {
      expect(v.status).toBe('NEEDS_REVIEW')
    }
  })

  it('extraction throws → 422 extraction_failed', async () => {
    vi.mocked(extractLabel).mockRejectedValueOnce(new Error('API timeout'))

    const req = mockReq({
      body: { application: spiritsApp, image: VALID_IMAGE_BASE64, media_type: 'image/jpeg' },
    })
    const res = mockRes()
    await handler(req, res)

    expect(res._status).toBe(422)
    expect((res._json as Record<string, unknown>)['error']).toBe('extraction_failed')
  })

  // ---- Response shape validation -----------------------------------------

  it('timings are numeric — extractMs, compareMs, totalMs are all numbers ≥ 0', async () => {
    const label: ExtractedLabel = {
      brand_name: { value: 'Blackwood Reserve', confidence: 'high' },
      class_type: { value: 'Straight Bourbon Whiskey', confidence: 'high' },
      abv_statement: { value: '45% Alc. Vol.', confidence: 'high' },
      net_contents: { value: '750 mL', confidence: 'high' },
      government_warning: PERFECT_WARNING,
    }
    vi.mocked(extractLabel).mockResolvedValueOnce({ label, usedRetryModel: false })

    const req = mockReq({
      body: { application: spiritsApp, image: VALID_IMAGE_BASE64, media_type: 'image/jpeg' },
    })
    const res = mockRes()
    await handler(req, res)

    expect(res._status).toBe(200)
    const timings = (res._json as Record<string, unknown>)['timings'] as Record<string, unknown>
    expect(typeof timings['extractMs']).toBe('number')
    expect(typeof timings['compareMs']).toBe('number')
    expect(typeof timings['totalMs']).toBe('number')
    expect(timings['extractMs'] as number).toBeGreaterThanOrEqual(0)
    expect(timings['compareMs'] as number).toBeGreaterThanOrEqual(0)
    expect(timings['totalMs'] as number).toBeGreaterThanOrEqual(0)
  })

  it('usedRetryModel field present — boolean in response', async () => {
    const label: ExtractedLabel = {
      brand_name: { value: 'Blackwood Reserve', confidence: 'high' },
      class_type: { value: 'Straight Bourbon Whiskey', confidence: 'high' },
      abv_statement: { value: '45% Alc. Vol.', confidence: 'high' },
      net_contents: { value: '750 mL', confidence: 'high' },
      government_warning: PERFECT_WARNING,
    }
    vi.mocked(extractLabel).mockResolvedValueOnce({ label, usedRetryModel: true })

    const req = mockReq({
      body: { application: spiritsApp, image: VALID_IMAGE_BASE64, media_type: 'image/jpeg' },
    })
    const res = mockRes()
    await handler(req, res)

    expect(res._status).toBe(200)
    const body = res._json as Record<string, unknown>
    expect(typeof body['usedRetryModel']).toBe('boolean')
    expect(body['usedRetryModel']).toBe(true)
  })

  it('verdict fields have expected shape — each verdict has field, status, expected, extracted, note, confidence', async () => {
    const label: ExtractedLabel = {
      brand_name: { value: 'Blackwood Reserve', confidence: 'high' },
      class_type: { value: 'Straight Bourbon Whiskey', confidence: 'high' },
      abv_statement: { value: '45% Alc. Vol.', confidence: 'high' },
      net_contents: { value: '750 mL', confidence: 'high' },
      government_warning: PERFECT_WARNING,
    }
    vi.mocked(extractLabel).mockResolvedValueOnce({ label, usedRetryModel: false })

    const req = mockReq({
      body: { application: spiritsApp, image: VALID_IMAGE_BASE64, media_type: 'image/jpeg' },
    })
    const res = mockRes()
    await handler(req, res)

    expect(res._status).toBe(200)
    const verdicts = (res._json as Record<string, unknown>)['verdicts'] as FieldVerdict[]
    expect(verdicts.length).toBeGreaterThan(0)
    for (const v of verdicts) {
      expect(typeof v.field).toBe('string')
      expect(['MATCH', 'NEEDS_REVIEW', 'MISMATCH']).toContain(v.status)
      expect(typeof v.expected).toBe('string')
      expect(typeof v.extracted).toBe('string')
      expect(typeof v.note).toBe('string')
      expect(['low', 'medium', 'high']).toContain(v.confidence)
    }
  })
})
