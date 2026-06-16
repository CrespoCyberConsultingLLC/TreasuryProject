import { describe, it, expect } from 'vitest'
import { parseNetContentsMl, compareNetContents } from './net-contents'

// ---------------------------------------------------------------------------
// parseNetContentsMl
// ---------------------------------------------------------------------------
describe('parseNetContentsMl', () => {
  it('parses millilitre suffix (lowercase)', () => {
    expect(parseNetContentsMl('750 mL')).toBe(750)
  })

  it('parses millilitre suffix (uppercase, no space)', () => {
    expect(parseNetContentsMl('750ML')).toBe(750)
  })

  it('parses millilitre suffix (all-lowercase, no space)', () => {
    expect(parseNetContentsMl('750ml')).toBe(750)
  })

  it('parses litre suffix (short, no space)', () => {
    expect(parseNetContentsMl('1.75L')).toBe(1750)
  })

  it('parses litre suffix (short, with space)', () => {
    expect(parseNetContentsMl('1.75 L')).toBe(1750)
  })

  it('parses "LITER" suffix', () => {
    expect(parseNetContentsMl('1 LITER')).toBe(1000)
  })

  it('parses "liter" suffix (lowercase)', () => {
    expect(parseNetContentsMl('1 liter')).toBe(1000)
  })

  it('parses "LITERS" suffix', () => {
    expect(parseNetContentsMl('2 LITERS')).toBe(2000)
  })

  it('parses fluid ounces (uppercase with space)', () => {
    // 25.4 fl oz * 29.5735 = 750.9... → rounds to 751
    expect(parseNetContentsMl('25.4 FL OZ')).toBe(751)
  })

  it('parses fluid ounces with dots (e.g. "fl. oz.")', () => {
    expect(parseNetContentsMl('25.4 fl. oz.')).toBe(751)
  })

  it('returns null for unparseable text', () => {
    expect(parseNetContentsMl('unknown')).toBeNull()
  })

  it('returns null for empty string', () => {
    expect(parseNetContentsMl('')).toBeNull()
  })

  it('returns null for a bare number with no unit', () => {
    expect(parseNetContentsMl('750')).toBeNull()
  })

  it('handles leading/trailing whitespace', () => {
    expect(parseNetContentsMl('  750 mL  ')).toBe(750)
  })

  it('rounds fractional millilitre values', () => {
    expect(parseNetContentsMl('750.4 mL')).toBe(750)
    expect(parseNetContentsMl('750.6 mL')).toBe(751)
  })

  it('converts 1.75 L correctly to 1750 mL', () => {
    expect(parseNetContentsMl('1.75 L')).toBe(1750)
  })

  it('converts 3 L correctly to 3000 mL', () => {
    expect(parseNetContentsMl('3 L')).toBe(3000)
  })

  it('parses centilitres: "75 cl" → 750', () => {
    expect(parseNetContentsMl('75 cl')).toBe(750)
    expect(parseNetContentsMl('75CL')).toBe(750)
    expect(parseNetContentsMl('70 CL')).toBe(700)
  })
})

// ---------------------------------------------------------------------------
// compareNetContents
// ---------------------------------------------------------------------------
describe('compareNetContents', () => {
  // Label vs application mismatch is always MISMATCH regardless of fill rules
  it('returns MISMATCH when labelMl !== applicationMl', () => {
    const result = compareNetContents(750, 1000, 'spirits')
    expect(result.status).toBe('MISMATCH')
    expect(result.note).toContain('750')
    expect(result.note).toContain('1000')
  })

  // Spirits fill enum
  it('returns MATCH for a valid spirits fill (750 mL)', () => {
    const result = compareNetContents(750, 750, 'spirits')
    expect(result.status).toBe('MATCH')
  })

  it('returns MATCH for a valid spirits fill (1750 mL)', () => {
    const result = compareNetContents(1750, 1750, 'spirits')
    expect(result.status).toBe('MATCH')
  })

  it('returns MISMATCH for an invalid spirits fill (e.g. 800 mL)', () => {
    const result = compareNetContents(800, 800, 'spirits')
    expect(result.status).toBe('MISMATCH')
  })

  // Wine fill enum
  it('returns MATCH for a valid wine fill (750 mL)', () => {
    const result = compareNetContents(750, 750, 'wine')
    expect(result.status).toBe('MATCH')
  })

  it('returns MATCH for wine ≥ 4 L in even-liter increments (4000 mL)', () => {
    const result = compareNetContents(4000, 4000, 'wine')
    expect(result.status).toBe('MATCH')
  })

  it('returns MATCH for wine ≥ 4 L in even-liter increments (5000 mL)', () => {
    const result = compareNetContents(5000, 5000, 'wine')
    expect(result.status).toBe('MATCH')
  })

  it('returns MISMATCH for wine 4500 mL (not divisible by 1000)', () => {
    const result = compareNetContents(4500, 4500, 'wine')
    expect(result.status).toBe('MISMATCH')
  })

  it('returns MISMATCH for an invalid wine fill not in enum (e.g. 400 mL)', () => {
    const result = compareNetContents(400, 400, 'wine')
    expect(result.status).toBe('MISMATCH')
  })

  // Malt — no fill enumeration
  it('returns MATCH for malt regardless of fill size', () => {
    expect(compareNetContents(355, 355, 'malt').status).toBe('MATCH')
    expect(compareNetContents(473, 473, 'malt').status).toBe('MATCH')
    expect(compareNetContents(99999, 99999, 'malt').status).toBe('MATCH')
  })

  // Note content sanity checks
  it('includes CFR reference in spirits MATCH note', () => {
    const result = compareNetContents(750, 750, 'spirits')
    expect(result.note).toContain('27 CFR 5.203')
  })

  it('includes CFR reference in wine MATCH note', () => {
    const result = compareNetContents(750, 750, 'wine')
    expect(result.note).toContain('27 CFR 4.72')
  })
})
