/**
 * Government Health Warning verbatim check (27 CFR 16.21/16.22).
 *
 * The warning canonicalizer normalizes unicode/whitespace/quote variants but PRESERVES
 * all punctuation so a missing comma is caught. Any wording/punctuation deviation →
 * MISMATCH. The "GOVERNMENT WARNING" caps check is deterministic; bold uncertainty →
 * NEEDS_REVIEW (never auto-fail). Implemented in S1 (TASK-S1-02).
 */
import type { Verdict } from '../../types/label.js'
import { GOVERNMENT_WARNING } from './constants.js'

export interface WarningCheck {
  status: Verdict
  /** Plain-language explanation for the UI. */
  note: string
  /** Character-level diff segments for UI highlighting. */
  diff: WarningDiffSegment[]
  /** Whether the all-caps "GOVERNMENT WARNING" prefix check passed. */
  capsOk: boolean
  /** True when bold could not be confirmed (→ NEEDS_REVIEW flag, never auto-fail). */
  boldUncertain: boolean
}

export interface WarningDiffSegment {
  type: 'equal' | 'added' | 'removed'
  text: string
}

/**
 * Punctuation-preserving canonicalization for the warning only.
 * Applies NFKC, curly→straight quotes, whitespace collapse, trim.
 * Does NOT strip punctuation — every comma and period must match.
 */
export function canonicalizeWarning(text: string): string {
  // 1. NFKC unicode normalization
  let result = text.normalize('NFKC')

  // 2. Curly quotes → straight quotes (single and double)
  result = result.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')

  // 3. Collapse runs of whitespace to a single space and trim
  //    (tabs, newlines, non-breaking spaces all become a single space)
  result = result.replace(/\s+/g, ' ').trim()

  return result
}

/**
 * Build character-level diff segments by comparing two strings.
 * Uses a simple LCS-based diff for UI highlighting.
 * Returns segments of type 'equal', 'added' (in expected but not extracted),
 * or 'removed' (in extracted but not expected).
 */
function buildDiff(extracted: string, expected: string): WarningDiffSegment[] {
  const m = extracted.length
  const n = expected.length

  // Build LCS table
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0))

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (extracted[i - 1] === expected[j - 1]) {
        dp[i]![j] = dp[i - 1]![j - 1]! + 1
      } else {
        dp[i]![j] = Math.max(dp[i - 1]![j]!, dp[i]![j - 1]!)
      }
    }
  }

  // Backtrack to produce diff operations
  const ops: Array<{ type: 'equal' | 'added' | 'removed'; ch: string }> = []
  let i = m
  let j = n

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && extracted[i - 1] === expected[j - 1]) {
      ops.push({ type: 'equal', ch: extracted[i - 1]! })
      i--
      j--
    } else if (j > 0 && (i === 0 || dp[i]![j - 1]! >= dp[i - 1]![j]!)) {
      // Character in expected but not in extracted → 'added' (missing from extracted)
      ops.push({ type: 'added', ch: expected[j - 1]! })
      j--
    } else {
      // Character in extracted but not in expected → 'removed' (extra in extracted)
      ops.push({ type: 'removed', ch: extracted[i - 1]! })
      i--
    }
  }

  ops.reverse()

  // Merge consecutive same-type ops into segments
  const segments: WarningDiffSegment[] = []
  for (const op of ops) {
    const last = segments[segments.length - 1]
    if (last && last.type === op.type) {
      last.text += op.ch
    } else {
      segments.push({ type: op.type, text: op.ch })
    }
  }

  return segments
}

/** Maximum warning text length to process — guards against adversarial/hallucinated input. */
const MAX_WARNING_LENGTH = 1000

export function checkWarning(
  extracted: string | null,
  prefixAllCaps: boolean | null,
  appearsBold: boolean | null,
): WarningCheck {
  const canonical = canonicalizeWarning(GOVERNMENT_WARNING)

  // Null extracted → cannot verify
  if (extracted === null) {
    return {
      status: 'NEEDS_REVIEW',
      note: 'Government warning text could not be extracted from the label.',
      diff: [],
      capsOk: prefixAllCaps === true,
      boldUncertain: appearsBold !== true,
    }
  }

  // Guard against adversarial/hallucinated input that would allocate a large DP table
  if (extracted.length > MAX_WARNING_LENGTH) {
    return {
      status: 'MISMATCH',
      note: `Extracted warning text exceeds ${MAX_WARNING_LENGTH} characters — likely not a valid government warning.`,
      diff: [],
      capsOk: prefixAllCaps === true,
      boldUncertain: appearsBold !== true,
    }
  }

  const canonicalExtracted = canonicalizeWarning(extracted)
  const capsOk = prefixAllCaps === true
  const boldUncertain = appearsBold !== true

  // Character-level diff for UI
  const diff = buildDiff(canonicalExtracted, canonical)

  // Wording/punctuation match check
  const textMatches = canonicalExtracted === canonical

  if (!textMatches) {
    return {
      status: 'MISMATCH',
      note: 'Government warning text does not match the required 27 CFR 16.21/16.22 verbatim wording.',
      diff,
      capsOk,
      boldUncertain,
    }
  }

  // Text matches — check for caps and bold uncertainty
  if (!capsOk) {
    return {
      status: 'MISMATCH',
      note: '"GOVERNMENT WARNING" prefix must appear in all caps per 27 CFR 16.21.',
      diff,
      capsOk,
      boldUncertain,
    }
  }

  if (boldUncertain) {
    return {
      status: 'NEEDS_REVIEW',
      note: 'Warning text matches verbatim but bold formatting could not be confirmed — manual review required.',
      diff,
      capsOk,
      boldUncertain,
    }
  }

  return {
    status: 'MATCH',
    note: 'Government warning text matches 27 CFR 16.21/16.22 verbatim wording, appears in all caps, and is bold.',
    diff,
    capsOk,
    boldUncertain,
  }
}
