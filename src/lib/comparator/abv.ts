/**
 * ABV / proof parsing and tolerance math (27 CFR 4.36 / 5.65 / 7.65).
 *
 * Parses "45% ALC./VOL.", "ALC. 45% BY VOL.", "90 PROOF" forms. Tolerances:
 * spirits ±0.3, malt ±0.3, wine ±1.5 (≤14%) / ±1.0 (>14%). The tolerance may NOT
 * cross a tax-class boundary. proof = 2×ABV cross-check: if the label's own proof and
 * ABV statements contradict each other → internal-inconsistency flag. Implemented in S1.
 */
import type { Commodity, Verdict } from '../../types/label'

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

/** Parse a free-text alcohol-content statement into structured values. */
export function parseAbv(_statement: string): ParsedAbv {
  throw new Error('TODO(TASK-S1-03): implement parseAbv')
}

/** Compare a parsed label ABV against the application value for a commodity. */
export function compareAbv(
  _labelAbv: number,
  _applicationAbv: number,
  _commodity: Commodity,
): AbvComparison {
  throw new Error('TODO(TASK-S1-03): implement compareAbv')
}
