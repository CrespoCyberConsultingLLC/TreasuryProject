/**
 * Shared domain types for LabelCheck.
 *
 * The model produces an `ExtractedLabel` (untrusted, Zod-validated at the API boundary).
 * Deterministic code compares it against `ApplicationData` and emits `FieldVerdict`s.
 * No verdict is ever produced by the model (constitution §2, ADR-0004).
 */

/** Per-field extraction confidence reported by the model. */
export type Confidence = 'low' | 'medium' | 'high'

/** The three possible per-field and overall outcomes. */
export type Verdict = 'MATCH' | 'NEEDS_REVIEW' | 'MISMATCH'

/** Commodity class — drives fill enums and ABV tolerances. */
export type Commodity = 'spirits' | 'wine' | 'malt'

/** A single extracted field: a value (or null if unreadable) plus confidence. */
export interface ExtractedField {
  value: string | null
  confidence: Confidence
}

/** The Government Warning carries two extra deterministic-check signals. */
export interface ExtractedWarning extends ExtractedField {
  /** Whether the "GOVERNMENT WARNING" prefix appears in all caps (null if unknown). */
  prefix_all_caps: boolean | null
  /** Whether the statement appears bold (best-effort; null if unknown). */
  appears_bold: boolean | null
}

/** The model's structured output (PROJECT-SPEC §9 schema). Untrusted until validated. */
export interface ExtractedLabel {
  brand_name: ExtractedField
  class_type: ExtractedField
  abv_statement: ExtractedField
  net_contents: ExtractedField
  government_warning: ExtractedWarning
}

/** The COLA application data the agent enters/selects — the source of truth to compare against. */
export interface ApplicationData {
  brand_name: string
  class_type: string
  /** Stated alcohol content as a percentage by volume, e.g. 45 for 45% ABV. */
  abv: number
  /** Net contents as the agent entered it, e.g. "750 mL". */
  net_contents: string
  commodity: Commodity
}

/** A deterministic per-field verdict produced by the comparator. */
export interface FieldVerdict {
  field: keyof ExtractedLabel
  status: Verdict
  /** What the application data expected (human-readable). */
  expected: string
  /** What the model extracted (human-readable; "(unreadable)" if null). */
  extracted: string
  /** Plain-language explanation of the verdict — surfaced in the UI "why" row. */
  note: string
  /** The model's confidence for this field, carried through for transparency. */
  confidence: Confidence
}

/** Per-stage timings for the latency budget (constitution §10). */
export interface Timings {
  extractMs: number
  compareMs: number
  totalMs: number
}

/** The comparator's output — verdicts + overall, timings filled by caller. */
export interface CompareResult {
  verdicts: FieldVerdict[]
  /** Overall = worst field (MISMATCH > NEEDS_REVIEW > MATCH). */
  overall: Verdict
}

/** The full /api/verify response for a single label. */
export interface VerifyResult {
  verdicts: FieldVerdict[]
  /** Overall = worst field (MISMATCH > NEEDS_REVIEW > MATCH). */
  overall: Verdict
  timings: Timings
  /** Whether the low-confidence retry model was used for extraction. */
  usedRetryModel: boolean
}
