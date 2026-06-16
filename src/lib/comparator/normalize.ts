/**
 * General-field text normalization (brand, class/type, net contents text).
 *
 * NEVER applied to the Government Warning — that has its own punctuation-preserving
 * canonicalizer in warning.ts (a missing comma must be caught). Implemented in S1.
 */
export interface NormalizeOptions {
  /** When true, also strip punctuation before comparison. */
  punctuationInsensitive?: boolean
}

/** Case-fold, collapse whitespace, curly→straight quotes, unicode NFKC. */
export function normalize(input: string, options?: NormalizeOptions): string {
  // 1. NFKC unicode normalization
  let result = input.normalize('NFKC')

  // 2. Curly quotes → straight quotes
  result = result.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')

  // 3. Case-fold
  result = result.toLowerCase()

  // 4. Optionally strip punctuation
  if (options?.punctuationInsensitive) {
    result = result.replace(/[^\p{L}\p{N}\s]/gu, '')
  }

  // 5. Collapse runs of whitespace to a single space and trim
  result = result.replace(/\s+/g, ' ').trim()

  return result
}

/** Levenshtein edit distance — used by the verdict ladder for near-miss detection. */
export function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length

  // Use a single row rolling array for O(min(m,n)) space
  let prev = new Array<number>(n + 1)
  let curr = new Array<number>(n + 1)

  for (let j = 0; j <= n; j++) prev[j] = j

  for (let i = 1; i <= m; i++) {
    curr[0] = i
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        curr[j] = prev[j - 1]!
      } else {
        curr[j] = 1 + Math.min(prev[j - 1]!, prev[j]!, curr[j - 1]!)
      }
    }
    // Swap references instead of copying element-by-element
    ;[prev, curr] = [curr, prev]
  }

  return prev[n]!
}
