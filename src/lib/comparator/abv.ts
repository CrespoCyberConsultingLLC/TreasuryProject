/**
 * ABV / proof parsing and tolerance math (27 CFR 4.36 / 5.65 / 7.65).
 *
 * Parses "45% ALC./VOL.", "ALC. 45% BY VOL.", "90 PROOF" forms. Tolerances:
 * spirits ±0.3, malt ±0.3, wine ±1.5 (≤14%) / ±1.0 (>14%). The tolerance may NOT
 * cross a tax-class boundary. proof = 2×ABV cross-check: if the label's own proof and
 * ABV statements contradict each other → internal-inconsistency flag. Implemented in S1.
 */
import type { Commodity, Verdict } from '../../types/label'
import { ABV_TOLERANCE } from './constants'

export interface ParsedAbv {
  /** ABV as a percentage by volume, or null if unparseable. */
  abv: number | null
  /** Proof if stated on the label, else null. */
  proof: number | null
  /** True when the label's own proof and ABV statements disagree. */
  internallyInconsistent: boolean
}

export interface AbvComparison {
  status: Verdict
  note: string
}

/**
 * Wine tax-class boundary per 27 CFR 4.36:
 * - Table wine: ≤14% ABV
 * - Dessert wine: >14% and ≤24% ABV
 */
const WINE_TABLE_DESSERT_BOUNDARY = 14

/**
 * Wine ABV tolerances (percentage points):
 * ±1.5 when ABV ≤ 14%, ±1.0 when ABV > 14%
 */
const WINE_TOLERANCE_TABLE = 1.5
const WINE_TOLERANCE_DESSERT = 1.0

/**
 * Regex patterns for ABV extraction.
 * Covers forms like:
 *   "45% ALC./VOL."
 *   "ALC. 45% BY VOL."
 *   "45% ALC/VOL"
 *   "ALCOHOL 45% BY VOLUME"
 *   "45 PERCENT ALC BY VOL"
 */
const ABV_PATTERNS: RegExp[] = [
  // "45% ALC./VOL." or "45% ALC/VOL" or "45% ALC. BY VOL." etc.
  /(\d+(?:\.\d+)?)\s*%\s*ALC\.?\s*(?:\/|BY)\s*VOL\.?/i,
  // "ALC. 45% BY VOL." or "ALCOHOL 45% BY VOL"
  /ALC(?:OHOL)?\.?\s+(\d+(?:\.\d+)?)\s*%\s+BY\s+VOL\.?/i,
  // "45% BY VOLUME" or "45% BY VOL"
  /(\d+(?:\.\d+)?)\s*%\s+BY\s+VOL(?:UME)?\.?/i,
  // "45% ALCOHOL BY VOLUME"
  /(\d+(?:\.\d+)?)\s*%\s+ALCOHOL\s+BY\s+VOLUME/i,
  // bare "45%" as last resort — only if nothing else matched
  /(\d+(?:\.\d+)?)\s*%/i,
]

/**
 * Regex pattern for PROOF extraction.
 * Covers "90 PROOF" or "90-PROOF" forms.
 */
const PROOF_PATTERN = /(\d+(?:\.\d+)?)\s*[-–]?\s*PROOF/i

/** Parse a free-text alcohol-content statement into structured values. */
export function parseAbv(statement: string): ParsedAbv {
  let abv: number | null = null
  let proof: number | null = null
  let internallyInconsistent = false

  // Try each ABV pattern in priority order (skip bare % until others fail)
  const specificPatterns = ABV_PATTERNS.slice(0, ABV_PATTERNS.length - 1)
  for (const pattern of specificPatterns) {
    const match = statement.match(pattern)
    if (match) {
      abv = parseFloat(match[1]!)
      break
    }
  }

  // Fall back to bare % if no specific pattern matched
  if (abv === null) {
    const bareMatch = statement.match(ABV_PATTERNS[ABV_PATTERNS.length - 1]!)
    if (bareMatch) {
      abv = parseFloat(bareMatch[1]!)
    }
  }

  // Try to extract proof
  const proofMatch = statement.match(PROOF_PATTERN)
  if (proofMatch) {
    proof = parseFloat(proofMatch[1]!)
    const abvFromProof = proof / 2

    if (abv === null) {
      // Derive ABV from proof when no explicit ABV statement present
      abv = abvFromProof
    } else {
      // Both stated: check consistency (allow ±0.05 rounding tolerance)
      if (Math.abs(abv - abvFromProof) > 0.05) {
        internallyInconsistent = true
      }
    }
  }

  return { abv, proof, internallyInconsistent }
}

/**
 * Determine the wine tax class for a given ABV value.
 * Returns 'table' for ≤14% and 'dessert' for >14%.
 */
function wineClass(abv: number): 'table' | 'dessert' {
  return abv <= WINE_TABLE_DESSERT_BOUNDARY ? 'table' : 'dessert'
}

/** Compare a parsed label ABV against the application value for a commodity. */
export function compareAbv(
  labelAbv: number,
  applicationAbv: number,
  commodity: Commodity,
): AbvComparison {
  const diff = Math.abs(labelAbv - applicationAbv)

  if (commodity === 'spirits') {
    const tolerance = ABV_TOLERANCE.spirits
    if (diff <= tolerance) {
      return {
        status: 'MATCH',
        note: `Label ABV ${labelAbv}% is within ±${tolerance}% of application ABV ${applicationAbv}%.`,
      }
    }
    return {
      status: 'MISMATCH',
      note: `Label ABV ${labelAbv}% differs from application ABV ${applicationAbv}% by ${diff.toFixed(2)}%, exceeding the ±${tolerance}% tolerance.`,
    }
  }

  if (commodity === 'malt') {
    const tolerance = ABV_TOLERANCE.malt
    if (diff <= tolerance) {
      return {
        status: 'MATCH',
        note: `Label ABV ${labelAbv}% is within ±${tolerance}% of application ABV ${applicationAbv}%.`,
      }
    }
    return {
      status: 'MISMATCH',
      note: `Label ABV ${labelAbv}% differs from application ABV ${applicationAbv}% by ${diff.toFixed(2)}%, exceeding the ±${tolerance}% tolerance.`,
    }
  }

  // commodity === 'wine'
  // Tolerance is determined by the application (true) ABV, per 27 CFR 4.36
  const tolerance =
    applicationAbv <= WINE_TABLE_DESSERT_BOUNDARY ? WINE_TOLERANCE_TABLE : WINE_TOLERANCE_DESSERT

  // Tax-class boundary check: the label value must not cross from one class to another
  if (diff <= tolerance) {
    const labelClass = wineClass(labelAbv)
    const appClass = wineClass(applicationAbv)
    if (labelClass !== appClass) {
      return {
        status: 'MISMATCH',
        note:
          `Label ABV ${labelAbv}% and application ABV ${applicationAbv}% fall in different ` +
          `tax classes (${labelClass} wine vs ${appClass} wine). Tolerance may not cross ` +
          `the ${WINE_TABLE_DESSERT_BOUNDARY}% tax-class boundary (27 CFR 4.36).`,
      }
    }
    return {
      status: 'MATCH',
      note: `Label ABV ${labelAbv}% is within ±${tolerance}% of application ABV ${applicationAbv}%.`,
    }
  }

  return {
    status: 'MISMATCH',
    note: `Label ABV ${labelAbv}% differs from application ABV ${applicationAbv}% by ${diff.toFixed(2)}%, exceeding the ±${tolerance}% tolerance.`,
  }
}
