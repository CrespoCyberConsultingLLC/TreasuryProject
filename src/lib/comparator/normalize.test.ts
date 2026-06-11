import { describe, it } from 'vitest'

// TDD skeleton (TASK-S1-01). Suites are .todo so CI is green until S1 implements them.
describe('normalize', () => {
  it.todo('case-folds input')
  it.todo('collapses runs of whitespace to a single space')
  it.todo('converts curly quotes to straight quotes')
  it.todo('applies unicode NFKC normalization')
  it.todo('trims leading/trailing whitespace')
  it.todo('optionally strips punctuation when punctuationInsensitive is set')
  it.todo('“STONE’S THROW” normalizes equal to "Stone\'s Throw"')
  it.todo('is never applied to the government warning string')
})

describe('levenshtein', () => {
  it.todo('returns 0 for identical strings')
  it.todo('returns edit distance for single substitutions/insertions/deletions')
})
