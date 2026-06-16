import { describe, it, expect } from 'vitest'
import { compareStringField, compareLabel, parseNetContentsMl } from './comparator'
import type { ApplicationData, ExtractedLabel } from '../../types/label'
import { GOVERNMENT_WARNING } from './constants'

// ---------------------------------------------------------------------------
// compareStringField
// ---------------------------------------------------------------------------
describe('compareStringField', () => {
  it('exact raw equality → MATCH', () => {
    const result = compareStringField('Blue Label', 'Blue Label', 'high')
    expect(result.status).toBe('MATCH')
  })

  it('"STONE\'S THROW" vs "Stone\'s Throw" → MATCH with note', () => {
    const result = compareStringField("STONE'S THROW", "Stone's Throw", 'high')
    expect(result.status).toBe('MATCH')
    expect(result.note).toBe('Matched after normalization')
  })

  it('Levenshtein ≤ 2 on ≥5-char strings → NEEDS_REVIEW', () => {
    // "Whisky" vs "Whiskey" — edit distance 1 after normalization, both ≥5 chars
    const result = compareStringField('Whisky', 'Whiskey', 'high')
    expect(result.status).toBe('NEEDS_REVIEW')
    expect(result.note).toBe('Close match — verify manually')
  })

  it('short strings (<5): "Gin" vs "Rum" → MISMATCH (no softening)', () => {
    const result = compareStringField('Gin', 'Rum', 'high')
    expect(result.status).toBe('MISMATCH')
  })

  it('"IPA" vs "APA" → MISMATCH', () => {
    const result = compareStringField('IPA', 'APA', 'high')
    expect(result.status).toBe('MISMATCH')
  })

  it('"Rye" vs "Rum" → MISMATCH', () => {
    const result = compareStringField('Rye', 'Rum', 'high')
    expect(result.status).toBe('MISMATCH')
  })

  it('low confidence overrides apparent equality → NEEDS_REVIEW', () => {
    const result = compareStringField('Blue Label', 'Blue Label', 'low')
    expect(result.status).toBe('NEEDS_REVIEW')
    expect(result.note).toBe('Low confidence extraction')
  })

  it('null extracted field → NEEDS_REVIEW', () => {
    const result = compareStringField('Blue Label', null, 'high')
    expect(result.status).toBe('NEEDS_REVIEW')
    expect(result.note).toBe('Field could not be read from label')
  })

  it('medium confidence proceeds through the normal comparison ladder', () => {
    // Medium confidence is trusted — only 'low' triggers the override
    const result = compareStringField('Blue Label', 'Blue Label', 'medium')
    expect(result.status).toBe('MATCH')
    expect(result.note).toBe('Exact match')
  })
})

// ---------------------------------------------------------------------------
// parseNetContentsMl (re-exported from net-contents via comparator)
// ---------------------------------------------------------------------------
describe('parseNetContentsMl', () => {
  it('"750ML" and "750 mL" both parse to 750', () => {
    expect(parseNetContentsMl('750ML')).toBe(750)
    expect(parseNetContentsMl('750 mL')).toBe(750)
  })

  it('parses liters and fluid ounces', () => {
    expect(parseNetContentsMl('1.75 L')).toBe(1750)
    expect(parseNetContentsMl('25.4 FL OZ')).toBe(751)
  })
})

// ---------------------------------------------------------------------------
// compareLabel
// ---------------------------------------------------------------------------

/** Minimal valid extracted label for spirits tests. */
function makeExtracted(overrides: Partial<ExtractedLabel> = {}): ExtractedLabel {
  return {
    brand_name: { value: 'Test Brand', confidence: 'high' },
    class_type: { value: 'Vodka', confidence: 'high' },
    abv_statement: { value: '40% ALC./VOL.', confidence: 'high' },
    net_contents: { value: '750 mL', confidence: 'high' },
    government_warning: {
      value: GOVERNMENT_WARNING,
      confidence: 'high',
      prefix_all_caps: true,
      appears_bold: true,
    },
    ...overrides,
  }
}

function makeApp(overrides: Partial<ApplicationData> = {}): ApplicationData {
  return {
    brand_name: 'Test Brand',
    class_type: 'Vodka',
    abv: 40,
    net_contents: '750 mL',
    commodity: 'spirits',
    ...overrides,
  }
}

describe('compareLabel', () => {
  it('spirits net contents must be in SPIRITS_FILLS_ML', () => {
    // 750 mL is valid for spirits → MATCH on net_contents
    const result = compareLabel(makeApp(), makeExtracted())
    const nc = result.verdicts.find((v) => v.field === 'net_contents')!
    expect(nc.status).toBe('MATCH')
  })

  it('spirits: non-standard fill → MISMATCH on net_contents', () => {
    // 777 mL is not in SPIRITS_FILLS_ML
    const result = compareLabel(
      makeApp({ net_contents: '777 mL' }),
      makeExtracted({ net_contents: { value: '777 mL', confidence: 'high' } }),
    )
    const nc = result.verdicts.find((v) => v.field === 'net_contents')!
    expect(nc.status).toBe('MISMATCH')
  })

  it('wine: MATCH if in WINE_FILLS_ML OR ≥4000 mL divisible by 1000 (4/5/6 L)', () => {
    // 4000 mL = 4 L even-liter rule
    const result = compareLabel(
      makeApp({ net_contents: '4000 mL', commodity: 'wine' }),
      makeExtracted({ net_contents: { value: '4000 mL', confidence: 'high' } }),
    )
    const nc = result.verdicts.find((v) => v.field === 'net_contents')!
    expect(nc.status).toBe('MATCH')
  })

  it('wine: 4.5 L rejected', () => {
    // 4500 mL — ≥4000 but not divisible by 1000
    const result = compareLabel(
      makeApp({ net_contents: '4.5 L', commodity: 'wine' }),
      makeExtracted({ net_contents: { value: '4.5 L', confidence: 'high' } }),
    )
    const nc = result.verdicts.find((v) => v.field === 'net_contents')!
    expect(nc.status).toBe('MISMATCH')
  })

  it('overall verdict is the worst field', () => {
    // Brand name mismatch should make overall MISMATCH even if other fields match
    const result = compareLabel(
      makeApp({ brand_name: 'Correct Brand' }),
      makeExtracted({ brand_name: { value: 'Wrong Brand', confidence: 'high' } }),
    )
    expect(result.overall).toBe('MISMATCH')
  })

  it('all fields matching → overall MATCH', () => {
    const result = compareLabel(makeApp(), makeExtracted())
    expect(result.overall).toBe('MATCH')
  })

  it('returns only verdicts and overall (no timings — caller measures those)', () => {
    const result = compareLabel(makeApp(), makeExtracted())
    expect(result).toHaveProperty('verdicts')
    expect(result).toHaveProperty('overall')
    expect(result).not.toHaveProperty('timings')
  })

  it('returns one FieldVerdict per extracted field', () => {
    const result = compareLabel(makeApp(), makeExtracted())
    const fields = result.verdicts.map((v) => v.field)
    expect(fields).toContain('brand_name')
    expect(fields).toContain('class_type')
    expect(fields).toContain('abv_statement')
    expect(fields).toContain('net_contents')
    expect(fields).toContain('government_warning')
    expect(result.verdicts).toHaveLength(5)
  })
})

// ---------------------------------------------------------------------------
// integration: full label scenarios
// ---------------------------------------------------------------------------

/** Build an ApplicationData fixture with sensible spirits defaults. */
function iApp(overrides: Partial<ApplicationData> = {}): ApplicationData {
  return {
    brand_name: 'Blackwood Reserve',
    class_type: 'Straight Bourbon Whiskey',
    abv: 45,
    net_contents: '750 mL',
    commodity: 'spirits',
    ...overrides,
  }
}

/** Build an ExtractedLabel fixture that exactly matches iApp() defaults. */
function iExtracted(overrides: Partial<ExtractedLabel> = {}): ExtractedLabel {
  return {
    brand_name: { value: 'Blackwood Reserve', confidence: 'high' },
    class_type: { value: 'Straight Bourbon Whiskey', confidence: 'high' },
    abv_statement: { value: '45% ALC./VOL.', confidence: 'high' },
    net_contents: { value: '750 mL', confidence: 'high' },
    government_warning: {
      value: GOVERNMENT_WARNING,
      confidence: 'high',
      prefix_all_caps: true,
      appears_bold: true,
    },
    ...overrides,
  }
}

describe('integration: full label scenarios', () => {
  // 1. Perfect spirits label — all fields match exactly → overall MATCH
  it('scenario 1: perfect spirits label → overall MATCH', () => {
    const result = compareLabel(iApp(), iExtracted())
    expect(result.overall).toBe('MATCH')
    for (const v of result.verdicts) {
      expect(v.status).toBe('MATCH')
    }
  })

  // 2. Near-miss brand name — off by 1 char on a long name → NEEDS_REVIEW on brand, overall NEEDS_REVIEW
  it('scenario 2: near-miss brand name (1 char off) → overall NEEDS_REVIEW', () => {
    // "Blackwood Reserve" vs "Blackwood Reserva" — edit distance 1, both ≥5 chars
    const result = compareLabel(
      iApp(),
      iExtracted({ brand_name: { value: 'Blackwood Reserva', confidence: 'high' } }),
    )
    const brand = result.verdicts.find((v) => v.field === 'brand_name')!
    expect(brand.status).toBe('NEEDS_REVIEW')
    expect(result.overall).toBe('NEEDS_REVIEW')
  })

  // 3. Wrong ABV (spirits) — label 45%, application 40% → ABV MISMATCH → overall MISMATCH
  it('scenario 3: wrong ABV (spirits, 5% off, beyond ±0.3 tolerance) → overall MISMATCH', () => {
    const result = compareLabel(
      iApp({ abv: 40 }),
      iExtracted({ abv_statement: { value: '45% ALC./VOL.', confidence: 'high' } }),
    )
    const abv = result.verdicts.find((v) => v.field === 'abv_statement')!
    expect(abv.status).toBe('MISMATCH')
    expect(result.overall).toBe('MISMATCH')
  })

  // 4. Wine with even-liter fill (5000 mL = 5 L) → net contents MATCH
  it('scenario 4: wine 5000 mL (5 L even-liter rule) → net contents MATCH', () => {
    const result = compareLabel(
      iApp({ net_contents: '5000 mL', commodity: 'wine' }),
      iExtracted({ net_contents: { value: '5000 mL', confidence: 'high' } }),
    )
    const nc = result.verdicts.find((v) => v.field === 'net_contents')!
    expect(nc.status).toBe('MATCH')
  })

  // 5. Wine with invalid fill (4500 mL — ≥4000 but not divisible by 1000) → net contents MISMATCH
  it('scenario 5: wine 4500 mL (non-even-liter) → net contents MISMATCH', () => {
    const result = compareLabel(
      iApp({ net_contents: '4500 mL', commodity: 'wine' }),
      iExtracted({ net_contents: { value: '4500 mL', confidence: 'high' } }),
    )
    const nc = result.verdicts.find((v) => v.field === 'net_contents')!
    expect(nc.status).toBe('MISMATCH')
  })

  // 6. Missing government warning — extracted value is null → NEEDS_REVIEW
  it('scenario 6: null government warning → NEEDS_REVIEW on warning, overall at least NEEDS_REVIEW', () => {
    const result = compareLabel(
      iApp(),
      iExtracted({
        government_warning: {
          value: null,
          confidence: 'high',
          prefix_all_caps: null,
          appears_bold: null,
        },
      }),
    )
    const warn = result.verdicts.find((v) => v.field === 'government_warning')!
    expect(warn.status).toBe('NEEDS_REVIEW')
    expect(result.overall).not.toBe('MATCH')
  })

  // 7. Government warning with missing comma after "WARNING" → MISMATCH
  it('scenario 7: government warning with punctuation deviation (missing comma) → MISMATCH', () => {
    const corruptedWarning = GOVERNMENT_WARNING.replace('GOVERNMENT WARNING:', 'GOVERNMENT WARNING')
    const result = compareLabel(
      iApp(),
      iExtracted({
        government_warning: {
          value: corruptedWarning,
          confidence: 'high',
          prefix_all_caps: true,
          appears_bold: true,
        },
      }),
    )
    const warn = result.verdicts.find((v) => v.field === 'government_warning')!
    expect(warn.status).toBe('MISMATCH')
    expect(result.overall).toBe('MISMATCH')
  })

  // 8. Low confidence on all extractable fields → all NEEDS_REVIEW
  // government_warning confidence is now checked directly (not via boldUncertain workaround)
  it('scenario 8: low confidence extraction across all fields → all NEEDS_REVIEW, overall NEEDS_REVIEW', () => {
    const result = compareLabel(
      iApp(),
      iExtracted({
        brand_name: { value: 'Blackwood Reserve', confidence: 'low' },
        class_type: { value: 'Straight Bourbon Whiskey', confidence: 'low' },
        abv_statement: { value: '45% ALC./VOL.', confidence: 'low' },
        net_contents: { value: '750 mL', confidence: 'low' },
        government_warning: {
          value: GOVERNMENT_WARNING,
          confidence: 'low',
          prefix_all_caps: true,
          appears_bold: true,
        },
      }),
    )
    for (const v of result.verdicts) {
      expect(v.status).toBe('NEEDS_REVIEW')
    }
    expect(result.overall).toBe('NEEDS_REVIEW')
  })

  // 9. Mixed results — brand MATCH, class NEEDS_REVIEW (near miss), ABV MISMATCH → overall MISMATCH
  it('scenario 9: mixed results (some MATCH, one NEEDS_REVIEW, one MISMATCH) → overall MISMATCH', () => {
    const result = compareLabel(
      iApp({ abv: 40 }),
      iExtracted({
        // class_type near-miss: "Straight Bourbon Whisky" vs "Straight Bourbon Whiskey" → NEEDS_REVIEW
        class_type: { value: 'Straight Bourbon Whisky', confidence: 'high' },
        // abv 5% off → MISMATCH
        abv_statement: { value: '45% ALC./VOL.', confidence: 'high' },
      }),
    )
    const brand = result.verdicts.find((v) => v.field === 'brand_name')!
    const classVerdict = result.verdicts.find((v) => v.field === 'class_type')!
    const abv = result.verdicts.find((v) => v.field === 'abv_statement')!

    expect(brand.status).toBe('MATCH')
    expect(classVerdict.status).toBe('NEEDS_REVIEW')
    expect(abv.status).toBe('MISMATCH')
    expect(result.overall).toBe('MISMATCH')
  })

  // 10. Malt beverage — malt commodity path (no fill enum restriction)
  it('scenario 10: malt beverage with standard can size (355 mL) → overall MATCH', () => {
    const result = compareLabel(
      iApp({
        brand_name: 'Hopyard IPA',
        class_type: 'Malt Beverage',
        abv: 5.2,
        net_contents: '355 mL',
        commodity: 'malt',
      }),
      iExtracted({
        brand_name: { value: 'Hopyard IPA', confidence: 'high' },
        class_type: { value: 'Malt Beverage', confidence: 'high' },
        abv_statement: { value: '5.2% ALC./VOL.', confidence: 'high' },
        net_contents: { value: '355 mL', confidence: 'high' },
      }),
    )
    const nc = result.verdicts.find((v) => v.field === 'net_contents')!
    expect(nc.status).toBe('MATCH')
    expect(result.overall).toBe('MATCH')
  })
})
