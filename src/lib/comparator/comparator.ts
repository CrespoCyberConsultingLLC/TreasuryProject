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
  FieldVerdict,
  Verdict,
  VerifyResult,
} from '../../types/label'
import { normalize, levenshtein } from './normalize'
import { parseAbv, compareAbv } from './abv'
import { parseNetContentsMl, compareNetContents } from './net-contents'
import { checkWarning } from './warning'

export interface FieldComparison {
  status: Verdict
  note: string
}

export { parseNetContentsMl } from './net-contents'

/** Single string-field verdict ladder, with confidence/null override. */
export function compareStringField(
  expected: string,
  extracted: string | null,
  confidence: Confidence,
): FieldComparison {
  // 1. Null extracted → cannot read field
  if (extracted === null) {
    return { status: 'NEEDS_REVIEW', note: 'Field could not be read from label' }
  }

  // 2. Low confidence overrides even an apparent match
  if (confidence === 'low') {
    return { status: 'NEEDS_REVIEW', note: 'Low confidence extraction' }
  }

  // 3. Exact raw equality
  if (expected === extracted) {
    return { status: 'MATCH', note: 'Exact match' }
  }

  // 4. Normalized equality
  const normExpected = normalize(expected)
  const normExtracted = normalize(extracted)
  if (normExpected === normExtracted) {
    return { status: 'MATCH', note: 'Matched after normalization' }
  }

  // 5. Near-miss: Levenshtein ≤ 2 on strings ≥ 5 chars
  if (normExpected.length >= 5 && normExtracted.length >= 5) {
    if (levenshtein(normExpected, normExtracted) <= 2) {
      return { status: 'NEEDS_REVIEW', note: 'Close match — verify manually' }
    }
  }

  // 6. Everything else
  return { status: 'MISMATCH', note: 'Field value does not match application data' }
}

/** Return the worst of two verdicts (MISMATCH > NEEDS_REVIEW > MATCH). */
function worstVerdict(a: Verdict, b: Verdict): Verdict {
  if (a === 'MISMATCH' || b === 'MISMATCH') return 'MISMATCH'
  if (a === 'NEEDS_REVIEW' || b === 'NEEDS_REVIEW') return 'NEEDS_REVIEW'
  return 'MATCH'
}

/** Full per-label comparison → per-field verdicts + overall (worst field) + timing slot. */
export function compareLabel(_app: ApplicationData, _extracted: ExtractedLabel): VerifyResult {
  const app = _app
  const extracted = _extracted
  const verdicts: FieldVerdict[] = []

  // brand_name
  const brandResult = compareStringField(
    app.brand_name,
    extracted.brand_name.value,
    extracted.brand_name.confidence,
  )
  verdicts.push({
    field: 'brand_name',
    status: brandResult.status,
    expected: app.brand_name,
    extracted: extracted.brand_name.value ?? '(unreadable)',
    note: brandResult.note,
    confidence: extracted.brand_name.confidence,
  })

  // class_type
  const classResult = compareStringField(
    app.class_type,
    extracted.class_type.value,
    extracted.class_type.confidence,
  )
  verdicts.push({
    field: 'class_type',
    status: classResult.status,
    expected: app.class_type,
    extracted: extracted.class_type.value ?? '(unreadable)',
    note: classResult.note,
    confidence: extracted.class_type.confidence,
  })

  // abv_statement
  const abvField = extracted.abv_statement
  let abvStatus: Verdict
  let abvNote: string
  if (abvField.value === null) {
    abvStatus = 'NEEDS_REVIEW'
    abvNote = 'Field could not be read from label'
  } else if (abvField.confidence === 'low') {
    abvStatus = 'NEEDS_REVIEW'
    abvNote = 'Low confidence extraction'
  } else {
    const parsed = parseAbv(abvField.value)
    if (parsed.abv === null) {
      abvStatus = 'NEEDS_REVIEW'
      abvNote = 'ABV value could not be parsed from extracted text'
    } else if (parsed.internallyInconsistent) {
      abvStatus = 'MISMATCH'
      abvNote = 'Label ABV and proof statements are internally inconsistent'
    } else {
      const abvComp = compareAbv(parsed.abv, app.abv, app.commodity)
      abvStatus = abvComp.status
      abvNote = abvComp.note
    }
  }
  verdicts.push({
    field: 'abv_statement',
    status: abvStatus,
    expected: `${app.abv}% ABV`,
    extracted: abvField.value ?? '(unreadable)',
    note: abvNote,
    confidence: abvField.confidence,
  })

  // net_contents
  const ncField = extracted.net_contents
  let ncStatus: Verdict
  let ncNote: string
  if (ncField.value === null) {
    ncStatus = 'NEEDS_REVIEW'
    ncNote = 'Field could not be read from label'
  } else if (ncField.confidence === 'low') {
    ncStatus = 'NEEDS_REVIEW'
    ncNote = 'Low confidence extraction'
  } else {
    const labelMl = parseNetContentsMl(ncField.value)
    const appMl = parseNetContentsMl(app.net_contents)
    if (labelMl === null) {
      ncStatus = 'NEEDS_REVIEW'
      ncNote = 'Net contents could not be parsed from extracted text'
    } else if (appMl === null) {
      ncStatus = 'NEEDS_REVIEW'
      ncNote = 'Net contents could not be parsed from application data'
    } else {
      const ncComp = compareNetContents(labelMl, appMl, app.commodity)
      ncStatus = ncComp.status
      ncNote = ncComp.note
    }
  }
  verdicts.push({
    field: 'net_contents',
    status: ncStatus,
    expected: app.net_contents,
    extracted: ncField.value ?? '(unreadable)',
    note: ncNote,
    confidence: ncField.confidence,
  })

  // government_warning — low confidence overrides just like other fields
  const warnField = extracted.government_warning
  let warnStatus: Verdict
  let warnNote: string
  if (warnField.confidence === 'low') {
    warnStatus = 'NEEDS_REVIEW'
    warnNote = 'Low confidence extraction'
  } else {
    const warnResult = checkWarning(
      warnField.value,
      warnField.prefix_all_caps,
      warnField.appears_bold,
    )
    warnStatus = warnResult.status
    warnNote = warnResult.note
  }
  verdicts.push({
    field: 'government_warning',
    status: warnStatus,
    expected: 'GOVERNMENT WARNING (27 CFR 16.21/16.22)',
    extracted: warnField.value ?? '(unreadable)',
    note: warnNote,
    confidence: warnField.confidence,
  })

  // Overall = worst field
  const overall = verdicts.reduce<Verdict>((acc, v) => worstVerdict(acc, v.status), 'MATCH')

  return {
    verdicts,
    overall,
    timings: { extractMs: 0, compareMs: 0, totalMs: 0 },
  }
}
