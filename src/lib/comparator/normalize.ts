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
export function normalize(_input: string, _options?: NormalizeOptions): string {
  throw new Error('TODO(TASK-S1-01): implement normalize')
}

/** Levenshtein edit distance — used by the verdict ladder for near-miss detection. */
export function levenshtein(_a: string, _b: string): number {
  throw new Error('TODO(TASK-S1-01): implement levenshtein')
}
