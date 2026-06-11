import { describe, it } from 'vitest'

// TDD skeleton (TASK-S1-03).
describe('parseAbv', () => {
  it.todo('parses "45% ALC./VOL."')
  it.todo('parses "ALC. 45% BY VOL."')
  it.todo('parses "90 PROOF" → abv 45')
  it.todo('flags internal inconsistency: "90 PROOF" + "40% ALC/VOL" on the same label')
  it.todo('returns null abv for unparseable text')
})

describe('compareAbv', () => {
  it.todo('45 vs 45.0 → MATCH')
  it.todo('spirits within ±0.3 → MATCH; outside → MISMATCH')
  it.todo('malt within ±0.3 → MATCH')
  it.todo('wine ±1.5 at ≤14% / ±1.0 at >14%')
  it.todo('tax-class boundary: table wine 13.5% label / 14.5% actual → MISMATCH')
})
