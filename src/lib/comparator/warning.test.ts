import { describe, it, expect } from 'vitest'
import { canonicalizeWarning, checkWarning } from './warning'
import { GOVERNMENT_WARNING } from './constants'

describe('canonicalizeWarning', () => {
  it('preserves punctuation', () => {
    const text = 'Hello, world. (1) Test: foo — bar.'
    // Should NOT strip commas, periods, colons, parentheses
    expect(canonicalizeWarning(text)).toBe('Hello, world. (1) Test: foo — bar.')
  })

  it('collapses whitespace', () => {
    expect(canonicalizeWarning('foo  bar\t\nbaz')).toBe('foo bar baz')
  })

  it('applies NFKC and converts curly quotes to straight', () => {
    // curly single quotes
    expect(canonicalizeWarning('\u2018hello\u2019')).toBe("'hello'")
    // curly double quotes
    expect(canonicalizeWarning('\u201Chello\u201D')).toBe('"hello"')
  })
})

describe('checkWarning', () => {
  it('exact canonical warning → MATCH', () => {
    const result = checkWarning(GOVERNMENT_WARNING, true, true)
    expect(result.status).toBe('MATCH')
    expect(result.capsOk).toBe(true)
    expect(result.boldUncertain).toBe(false)
    expect(result.diff.every((s) => s.type === 'equal')).toBe(true)
  })

  it('missing comma → MISMATCH (punctuation preserved)', () => {
    // Remove the comma after "General" to create a punctuation deviation
    const withoutComma = GOVERNMENT_WARNING.replace(
      'According to the Surgeon General,',
      'According to the Surgeon General',
    )
    const result = checkWarning(withoutComma, true, true)
    expect(result.status).toBe('MISMATCH')
  })

  it('a single changed/missing word → MISMATCH', () => {
    const modified = GOVERNMENT_WARNING.replace('women should not drink', 'women must not drink')
    const result = checkWarning(modified, true, true)
    expect(result.status).toBe('MISMATCH')
  })

  it('curly-quote / unicode / whitespace variants of exact wording → MATCH', () => {
    // Replace straight apostrophes with curly ones, and add extra whitespace
    const variant = GOVERNMENT_WARNING.replace(/'/g, '\u2019') // curly apostrophes (none in warning but sanity check)
      .replace(/ {2}/g, '   ') // double spaces to triple (none present, but normalizes)
    // Add leading/trailing whitespace
    const withWhitespace = '  ' + variant + '  '
    const result = checkWarning(withWhitespace, true, true)
    expect(result.status).toBe('MATCH')
  })

  it('"GOVERNMENT WARNING" not in all caps → caps check fails → MISMATCH', () => {
    const result = checkWarning(GOVERNMENT_WARNING, false, true)
    expect(result.status).toBe('MISMATCH')
    expect(result.capsOk).toBe(false)
  })

  it('prefixAllCaps null treated as caps-not-confirmed → MISMATCH', () => {
    const result = checkWarning(GOVERNMENT_WARNING, null, true)
    expect(result.status).toBe('MISMATCH')
    expect(result.capsOk).toBe(false)
  })

  it('appears_bold null → boldUncertain flag, status NEEDS_REVIEW (not auto-fail)', () => {
    const result = checkWarning(GOVERNMENT_WARNING, true, null)
    expect(result.status).toBe('NEEDS_REVIEW')
    expect(result.boldUncertain).toBe(true)
    // Should NOT be MISMATCH solely because of bold
    expect(result.status).not.toBe('MISMATCH')
  })

  it('appears_bold false → boldUncertain flag, status NEEDS_REVIEW (not auto-fail)', () => {
    const result = checkWarning(GOVERNMENT_WARNING, true, false)
    expect(result.status).toBe('NEEDS_REVIEW')
    expect(result.boldUncertain).toBe(true)
  })

  it('null extracted warning → NEEDS_REVIEW', () => {
    const result = checkWarning(null, true, true)
    expect(result.status).toBe('NEEDS_REVIEW')
    expect(result.diff).toHaveLength(0)
    expect(result.note).toMatch(/could not be extracted/i)
  })

  it('produces character-level diff segments for the UI', () => {
    // Use a modified warning that differs in one word
    const modified = GOVERNMENT_WARNING.replace('birth defects', 'birth issues')
    const result = checkWarning(modified, true, true)
    expect(result.status).toBe('MISMATCH')
    // There must be at least one 'added' and one 'removed' segment
    const types = result.diff.map((s) => s.type)
    expect(types).toContain('added')
    expect(types).toContain('removed')
    expect(types).toContain('equal')
  })

  it('diff is empty array when extracted is null', () => {
    const result = checkWarning(null, null, null)
    expect(result.diff).toEqual([])
  })

  it('exact match produces only equal diff segments', () => {
    const result = checkWarning(GOVERNMENT_WARNING, true, true)
    expect(result.diff.length).toBeGreaterThan(0)
    expect(result.diff.every((s) => s.type === 'equal')).toBe(true)
  })

  it('case variation in body text → MISMATCH (canonicalization is case-sensitive by design)', () => {
    // The regulation requires specific verbatim text including casing for the warning body.
    // OCR case variants are treated as deviations that require human review via MISMATCH.
    const lowercased = GOVERNMENT_WARNING.replace('According', 'according')
    const result = checkWarning(lowercased, true, true)
    expect(result.status).toBe('MISMATCH')
  })

  it('excessively long extracted text → MISMATCH (input length guard)', () => {
    const longText = 'A'.repeat(1500)
    const result = checkWarning(longText, true, true)
    expect(result.status).toBe('MISMATCH')
    expect(result.note).toContain('exceeds')
  })
})
