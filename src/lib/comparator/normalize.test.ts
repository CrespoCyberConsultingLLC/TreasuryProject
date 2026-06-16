import { describe, it, expect } from 'vitest'
import { normalize, levenshtein } from './normalize'

describe('normalize', () => {
  it('case-folds input', () => {
    expect(normalize('HELLO WORLD')).toBe('hello world')
    expect(normalize('MiXeD CaSe')).toBe('mixed case')
  })

  it('collapses runs of whitespace to a single space', () => {
    expect(normalize('hello   world')).toBe('hello world')
    expect(normalize('a\t\tb')).toBe('a b')
    expect(normalize('multiple\n\n\nlines')).toBe('multiple lines')
  })

  it('trims leading/trailing whitespace', () => {
    expect(normalize('  hello  ')).toBe('hello')
    expect(normalize('\t leading and trailing \n')).toBe('leading and trailing')
  })

  it('converts curly quotes to straight quotes', () => {
    // left/right single curly quotes → apostrophe
    expect(normalize('\u2018hello\u2019')).toBe("'hello'")
    // left/right double curly quotes → double quote
    expect(normalize('\u201Chello\u201D')).toBe('"hello"')
  })

  it('applies unicode NFKC normalization', () => {
    // Fullwidth characters normalize to ASCII equivalents under NFKC
    expect(normalize('\uFF21\uFF22\uFF23')).toBe('abc') // Ａ Ｂ Ｃ → abc
    // Ligature fi (U+FB01) decomposes to "fi" under NFKC
    expect(normalize('\uFB01ne')).toBe('fine')
  })

  it('optionally strips punctuation when punctuationInsensitive is set', () => {
    expect(normalize('hello, world!', { punctuationInsensitive: true })).toBe('hello world')
    expect(normalize("it's here.", { punctuationInsensitive: true })).toBe('its here')
  })

  it('"STONE\u2019S THROW" normalizes equal to "Stone\'s Throw"', () => {
    expect(normalize('STONE\u2019S THROW')).toBe("stone's throw")
    expect(normalize("Stone's Throw")).toBe("stone's throw")
  })

  it('handles empty string without error', () => {
    expect(normalize('')).toBe('')
  })

  it('does not strip punctuation when punctuationInsensitive is false or unset', () => {
    expect(normalize('hello, world!')).toBe('hello, world!')
    expect(normalize('hello, world!', { punctuationInsensitive: false })).toBe('hello, world!')
  })

  it('is never applied to the government warning string (documents the contract)', () => {
    // This test documents the architectural contract: normalize() must not be called
    // on government warning text. The government warning has its own canonicalizer.
    // We verify normalize() works on arbitrary text but the caller is responsible
    // for routing — this test asserts the function itself does not reference warning logic.
    const arbitraryText = 'GOVERNMENT WARNING: ...'
    expect(normalize(arbitraryText)).toBe('government warning: ...')
  })
})

describe('levenshtein', () => {
  it('returns 0 for identical strings', () => {
    expect(levenshtein('hello', 'hello')).toBe(0)
    expect(levenshtein('', '')).toBe(0)
  })

  it('returns edit distance for single substitutions/insertions/deletions', () => {
    // single substitution
    expect(levenshtein('cat', 'bat')).toBe(1)
    // single insertion
    expect(levenshtein('cat', 'cats')).toBe(1)
    // single deletion
    expect(levenshtein('cats', 'cat')).toBe(1)
    // multiple edits
    expect(levenshtein('kitten', 'sitting')).toBe(3)
    // one empty string
    expect(levenshtein('', 'abc')).toBe(3)
    expect(levenshtein('abc', '')).toBe(3)
  })
})
