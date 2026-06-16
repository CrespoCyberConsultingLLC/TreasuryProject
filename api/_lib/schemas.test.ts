import { describe, expect, it } from 'vitest'
import { extractedLabelSchema, verifyRequestSchema } from './schemas'

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const validExtractedLabel = {
  brand_name: { value: "Jack Daniel's", confidence: 'high' },
  class_type: { value: 'Tennessee Whiskey', confidence: 'high' },
  abv_statement: { value: '40% Alc. Vol.', confidence: 'medium' },
  net_contents: { value: '750 mL', confidence: 'high' },
  government_warning: {
    value: 'GOVERNMENT WARNING: (1) According to the Surgeon General...',
    confidence: 'high',
    prefix_all_caps: true,
    appears_bold: false,
  },
}

const validVerifyRequest = {
  application: {
    brand_name: "Jack Daniel's",
    class_type: 'Tennessee Whiskey',
    abv: 40,
    net_contents: '750 mL',
    commodity: 'spirits',
  },
  image:
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  media_type: 'image/png',
}

// ---------------------------------------------------------------------------
// extractedLabelSchema
// ---------------------------------------------------------------------------

describe('extractedLabelSchema', () => {
  it('accepts a fully valid extraction output', () => {
    const result = extractedLabelSchema.safeParse(validExtractedLabel)
    expect(result.success).toBe(true)
  })

  it('allows null value for ExtractedField (unreadable field)', () => {
    const input = {
      ...validExtractedLabel,
      abv_statement: { value: null, confidence: 'low' },
    }
    const result = extractedLabelSchema.safeParse(input)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.abv_statement.value).toBeNull()
    }
  })

  it('allows null prefix_all_caps and appears_bold on government_warning', () => {
    const input = {
      ...validExtractedLabel,
      government_warning: {
        value: 'GOVERNMENT WARNING: ...',
        confidence: 'medium',
        prefix_all_caps: null,
        appears_bold: null,
      },
    }
    const result = extractedLabelSchema.safeParse(input)
    expect(result.success).toBe(true)
  })

  it('rejects an invalid confidence level', () => {
    const input = {
      ...validExtractedLabel,
      brand_name: { value: 'Acme', confidence: 'very_high' },
    }
    const result = extractedLabelSchema.safeParse(input)
    expect(result.success).toBe(false)
  })

  it('rejects when a top-level field is missing', () => {
    const { net_contents: _removed, ...input } = validExtractedLabel
    const result = extractedLabelSchema.safeParse(input)
    expect(result.success).toBe(false)
  })

  it('rejects when confidence is missing from an ExtractedField', () => {
    const input = {
      ...validExtractedLabel,
      class_type: { value: 'Bourbon' },
    }
    const result = extractedLabelSchema.safeParse(input)
    expect(result.success).toBe(false)
  })

  it('strips unknown extra fields on the extraction output', () => {
    const input = {
      ...validExtractedLabel,
      brand_name: { value: 'Acme', confidence: 'high', extra_field: 'sneaky' },
    }
    const result = extractedLabelSchema.safeParse(input)
    expect(result.success).toBe(true)
    if (result.success) {
      // extra_field must not survive
      expect(Object.keys(result.data.brand_name)).not.toContain('extra_field')
    }
  })

  it('rejects a non-object input', () => {
    expect(extractedLabelSchema.safeParse(null).success).toBe(false)
    expect(extractedLabelSchema.safeParse('string').success).toBe(false)
    expect(extractedLabelSchema.safeParse(42).success).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// verifyRequestSchema
// ---------------------------------------------------------------------------

describe('verifyRequestSchema', () => {
  it('accepts a fully valid request body', () => {
    const result = verifyRequestSchema.safeParse(validVerifyRequest)
    expect(result.success).toBe(true)
  })

  it('rejects a missing application field', () => {
    const { application: _removed, ...input } = validVerifyRequest
    const result = verifyRequestSchema.safeParse(input)
    expect(result.success).toBe(false)
  })

  it('rejects an invalid commodity value', () => {
    const input = {
      ...validVerifyRequest,
      application: { ...validVerifyRequest.application, commodity: 'beer' },
    }
    const result = verifyRequestSchema.safeParse(input)
    expect(result.success).toBe(false)
  })

  it('rejects a non-positive ABV (zero)', () => {
    const input = {
      ...validVerifyRequest,
      application: { ...validVerifyRequest.application, abv: 0 },
    }
    const result = verifyRequestSchema.safeParse(input)
    expect(result.success).toBe(false)
  })

  it('rejects a non-positive ABV (negative)', () => {
    const input = {
      ...validVerifyRequest,
      application: { ...validVerifyRequest.application, abv: -5 },
    }
    const result = verifyRequestSchema.safeParse(input)
    expect(result.success).toBe(false)
  })

  it('rejects an empty image string', () => {
    const input = { ...validVerifyRequest, image: '' }
    const result = verifyRequestSchema.safeParse(input)
    expect(result.success).toBe(false)
  })

  it('rejects an empty media_type', () => {
    const input = { ...validVerifyRequest, media_type: '' }
    const result = verifyRequestSchema.safeParse(input)
    expect(result.success).toBe(false)
  })

  it('rejects when a required application sub-field is missing', () => {
    const { brand_name: _removed, ...appWithoutBrand } = validVerifyRequest.application
    const input = { ...validVerifyRequest, application: appWithoutBrand }
    const result = verifyRequestSchema.safeParse(input)
    expect(result.success).toBe(false)
  })

  it('strips unknown top-level extra fields', () => {
    const input = { ...validVerifyRequest, unexpected_key: 'value' }
    const result = verifyRequestSchema.safeParse(input)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(Object.keys(result.data)).not.toContain('unexpected_key')
    }
  })

  it('accepts all valid commodity values', () => {
    const commodities = ['spirits', 'wine', 'malt'] as const
    for (const commodity of commodities) {
      const input = {
        ...validVerifyRequest,
        application: { ...validVerifyRequest.application, commodity },
      }
      expect(verifyRequestSchema.safeParse(input).success).toBe(true)
    }
  })
})
