import { describe, it } from 'vitest'

// TDD skeleton (TASK-S1-04 / TASK-S1-05). Integration cases land in TASK-S1-06.
describe('compareStringField', () => {
  it.todo('exact raw equality → MATCH')
  it.todo('"STONE\'S THROW" vs "Stone\'s Throw" → MATCH with note')
  it.todo('Levenshtein ≤ 2 on ≥5-char strings → NEEDS_REVIEW')
  it.todo('short strings (<5): "Gin" vs "Rum" → MISMATCH (no softening)')
  it.todo('"IPA" vs "APA", "Rye" vs "Rum" → MISMATCH')
  it.todo('low confidence overrides apparent equality → NEEDS_REVIEW')
  it.todo('null extracted field → NEEDS_REVIEW')
})

describe('parseNetContentsMl', () => {
  it.todo('"750ML" and "750 mL" both parse to 750')
  it.todo('parses liters and fluid ounces')
})

describe('compareLabel', () => {
  it.todo('spirits net contents must be in SPIRITS_FILLS_ML')
  it.todo('wine: MATCH if in WINE_FILLS_ML OR ≥4000 mL divisible by 1000 (4/5/6 L)')
  it.todo('wine: 4.5 L rejected')
  it.todo('overall verdict is the worst field')
})
