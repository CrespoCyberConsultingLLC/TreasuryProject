/**
 * Government Health Warning verbatim check (27 CFR 16.21/16.22).
 *
 * The warning canonicalizer normalizes unicode/whitespace/quote variants but PRESERVES
 * all punctuation so a missing comma is caught. Any wording/punctuation deviation →
 * MISMATCH. The "GOVERNMENT WARNING" caps check is deterministic; bold uncertainty →
 * NEEDS_REVIEW (never auto-fail). Implemented in S1 (TASK-S1-02).
 */
import type { Verdict } from '../../types/label'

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

/** Punctuation-preserving canonicalization for the warning only. */
export function canonicalizeWarning(_text: string): string {
  throw new Error('TODO(TASK-S1-02): implement canonicalizeWarning')
}

export function checkWarning(
  _extracted: string | null,
  _prefixAllCaps: boolean | null,
  _appearsBold: boolean | null,
): WarningCheck {
  throw new Error('TODO(TASK-S1-02): implement checkWarning')
}
