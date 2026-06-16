import { describe, it, expect } from 'vitest'
import { parseAbv, compareAbv } from './abv'

describe('parseAbv', () => {
  it('parses "45% ALC./VOL."', () => {
    const result = parseAbv('45% ALC./VOL.')
    expect(result.abv).toBe(45)
    expect(result.proof).toBeNull()
    expect(result.internallyInconsistent).toBe(false)
  })

  it('parses "ALC. 45% BY VOL."', () => {
    const result = parseAbv('ALC. 45% BY VOL.')
    expect(result.abv).toBe(45)
    expect(result.proof).toBeNull()
    expect(result.internallyInconsistent).toBe(false)
  })

  it('parses "90 PROOF" → abv 45, proof 90', () => {
    const result = parseAbv('90 PROOF')
    expect(result.abv).toBe(45)
    expect(result.proof).toBe(90)
    expect(result.internallyInconsistent).toBe(false)
  })

  it('parses "45% ALC/VOL" (no dots)', () => {
    const result = parseAbv('45% ALC/VOL')
    expect(result.abv).toBe(45)
    expect(result.proof).toBeNull()
    expect(result.internallyInconsistent).toBe(false)
  })

  it('parses decimal ABV "13.5% ALC./VOL."', () => {
    const result = parseAbv('13.5% ALC./VOL.')
    expect(result.abv).toBe(13.5)
    expect(result.proof).toBeNull()
    expect(result.internallyInconsistent).toBe(false)
  })

  it('parses label with both ABV and consistent proof', () => {
    const result = parseAbv('40% ALC./VOL. 80 PROOF')
    expect(result.abv).toBe(40)
    expect(result.proof).toBe(80)
    expect(result.internallyInconsistent).toBe(false)
  })

  it('flags internal inconsistency: "90 PROOF" + "40% ALC/VOL" on the same label', () => {
    const result = parseAbv('40% ALC/VOL 90 PROOF')
    expect(result.abv).toBe(40)
    expect(result.proof).toBe(90)
    expect(result.internallyInconsistent).toBe(true)
  })

  it('returns null abv for unparseable text', () => {
    const result = parseAbv('no alcohol content stated here')
    expect(result.abv).toBeNull()
    expect(result.proof).toBeNull()
    expect(result.internallyInconsistent).toBe(false)
  })

  it('parses "ALCOHOL 45% BY VOLUME"', () => {
    const result = parseAbv('ALCOHOL 45% BY VOLUME')
    expect(result.abv).toBe(45)
    expect(result.proof).toBeNull()
    expect(result.internallyInconsistent).toBe(false)
  })

  it('parses "45% BY VOL."', () => {
    const result = parseAbv('45% BY VOL.')
    expect(result.abv).toBe(45)
    expect(result.proof).toBeNull()
    expect(result.internallyInconsistent).toBe(false)
  })
})

describe('compareAbv', () => {
  it('45 vs 45.0 → MATCH for spirits', () => {
    const result = compareAbv(45, 45.0, 'spirits')
    expect(result.status).toBe('MATCH')
  })

  it('spirits within ±0.3 → MATCH', () => {
    expect(compareAbv(45.2, 45.0, 'spirits').status).toBe('MATCH')
    expect(compareAbv(44.8, 45.0, 'spirits').status).toBe('MATCH')
    expect(compareAbv(45.3, 45.0, 'spirits').status).toBe('MATCH')
  })

  it('spirits outside ±0.3 → MISMATCH', () => {
    expect(compareAbv(45.4, 45.0, 'spirits').status).toBe('MISMATCH')
    expect(compareAbv(44.6, 45.0, 'spirits').status).toBe('MISMATCH')
  })

  it('malt within ±0.3 → MATCH', () => {
    expect(compareAbv(5.2, 5.0, 'malt').status).toBe('MATCH')
    expect(compareAbv(5.3, 5.0, 'malt').status).toBe('MATCH')
  })

  it('malt outside ±0.3 → MISMATCH', () => {
    expect(compareAbv(5.4, 5.0, 'malt').status).toBe('MISMATCH')
  })

  it('wine ±1.5 at ≤14%: within tolerance → MATCH', () => {
    // Both table wine (≤14%), diff within ±1.5
    expect(compareAbv(12.0, 13.0, 'wine').status).toBe('MATCH')
    expect(compareAbv(13.5, 12.5, 'wine').status).toBe('MATCH')
  })

  it('wine ±1.5 at ≤14%: outside tolerance → MISMATCH', () => {
    expect(compareAbv(11.4, 13.0, 'wine').status).toBe('MISMATCH')
  })

  it('wine ±1.0 at >14%: within tolerance → MATCH', () => {
    expect(compareAbv(15.5, 15.0, 'wine').status).toBe('MATCH')
    expect(compareAbv(14.5, 15.0, 'wine').status).toBe('MATCH')
  })

  it('wine ±1.0 at >14%: outside tolerance → MISMATCH', () => {
    expect(compareAbv(13.9, 15.0, 'wine').status).toBe('MISMATCH')
  })

  it('tax-class boundary: table wine 13.5% label / 14.5% actual → MISMATCH', () => {
    // diff = 1.0, within ±1.5, but crosses the 14% table/dessert boundary
    const result = compareAbv(13.5, 14.5, 'wine')
    expect(result.status).toBe('MISMATCH')
    expect(result.note).toMatch(/tax-class boundary|tax class/i)
  })

  it('tax-class boundary: same class on both sides → MATCH', () => {
    // Both table wine, diff = 1.0 within ±1.5
    expect(compareAbv(12.0, 13.0, 'wine').status).toBe('MATCH')
    // Both dessert wine, diff = 0.5 within ±1.0
    expect(compareAbv(15.5, 15.0, 'wine').status).toBe('MATCH')
  })

  it('note contains label and application ABV values', () => {
    const result = compareAbv(45, 45.5, 'spirits')
    expect(result.note).toContain('45')
    expect(result.note).toContain('45.5')
  })

  it('wine: exact boundary value (14.0 vs 14.0) → MATCH', () => {
    expect(compareAbv(14.0, 14.0, 'wine').status).toBe('MATCH')
  })

  it('wine: 14.5 label vs 14.0 application → MISMATCH (crosses tax-class boundary)', () => {
    // diff = 0.5, within ±1.5 tolerance for table wine, but crosses 14% boundary
    const result = compareAbv(14.5, 14.0, 'wine')
    expect(result.status).toBe('MISMATCH')
    expect(result.note).toMatch(/tax.class/i)
  })

  it('wine: 15.5 label vs 14.0 application → MISMATCH (exceeds tolerance)', () => {
    // diff = 1.5, at boundary of ±1.5 tolerance for table wine, but also crosses class
    const result = compareAbv(15.5, 14.0, 'wine')
    expect(result.status).toBe('MISMATCH')
  })
})
