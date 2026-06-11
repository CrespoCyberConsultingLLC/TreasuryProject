import { describe, it } from 'vitest'

// TDD skeleton (TASK-S1-02).
describe('checkWarning', () => {
  it.todo('exact canonical warning → MATCH')
  it.todo('missing comma → MISMATCH (punctuation preserved)')
  it.todo('a single changed/missing word → MISMATCH')
  it.todo('curly-quote / unicode / whitespace variants of exact wording → MATCH')
  it.todo('"GOVERNMENT WARNING" not in all caps → caps check fails')
  it.todo('appears_bold null/false → boldUncertain flag, status NEEDS_REVIEW not auto-fail')
  it.todo('null extracted warning → NEEDS_REVIEW')
  it.todo('produces character-level diff segments for the UI')
})
