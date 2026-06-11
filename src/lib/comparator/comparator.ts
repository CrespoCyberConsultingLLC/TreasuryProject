/**
 * Verdict aggregation — the deterministic core (ADR-0004). Implemented in S1.
 *
 * String ladder (brand / class-type): exact raw equality → MATCH; normalized equality →
 * MATCH with note; Levenshtein ≤ 2 on strings ≥ 5 chars → NEEDS_REVIEW; any edit distance
 * on short strings (< 5) → MISMATCH; else MISMATCH. Low confidence or null field always
 * overrides apparent equality → NEEDS_REVIEW. Net contents parsed to mL and checked against
 * the commodity fill rules (spirits/wine enums; wine even-liter ≥4 L; malt US-measure).
 * Overall verdict = worst field.
 */
import type {
  ApplicationData,
  Confidence,
  ExtractedLabel,
  Verdict,
  VerifyResult,
} from '../../types/label'

export interface FieldComparison {
  status: Verdict
  note: string
}

/** Parse a net-contents string to milliliters, or null if unparseable. */
export function parseNetContentsMl(_text: string): number | null {
  throw new Error('TODO(TASK-S1-04): implement parseNetContentsMl')
}

/** Single string-field verdict ladder, with confidence/null override. */
export function compareStringField(
  _expected: string,
  _extracted: string | null,
  _confidence: Confidence,
): FieldComparison {
  throw new Error('TODO(TASK-S1-05): implement compareStringField')
}

/** Full per-label comparison → per-field verdicts + overall (worst field) + timing slot. */
export function compareLabel(_app: ApplicationData, _extracted: ExtractedLabel): VerifyResult {
  throw new Error('TODO(TASK-S1-05): implement compareLabel')
}
