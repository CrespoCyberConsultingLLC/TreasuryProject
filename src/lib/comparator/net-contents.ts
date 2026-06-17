/**
 * Net contents parsing and fill-rule validation.
 *
 * parseNetContentsMl: converts label strings like "750 mL", "1.75 L", "25.4 FL OZ"
 * to milliliters (integer or null if unparseable).
 *
 * compareNetContents: checks parsed mL against commodity fill rules (27 CFR 5.203,
 * 27 CFR 4.72) and returns a Verdict + explanatory note.
 */
import type { Commodity, Verdict } from '../../types/label.js'
import { SPIRITS_FILLS_ML, WINE_FILLS_ML } from './constants.js'

const FL_OZ_TO_ML = 29.5735

/**
 * Parse a net-contents string to milliliters, or null if unparseable.
 *
 * Supported formats (case-insensitive):
 *   "750 mL", "750ML", "750ml"          → 750
 *   "1.75 L", "1.75L", "1.75 LITER(S)"  → 1750
 *   "25.4 FL OZ", "25.4 fl. oz."         → Math.round(25.4 * 29.5735) = 751
 *   "1 LITER", "1 liter"                 → 1000
 */
export function parseNetContentsMl(text: string): number | null {
  const t = text.trim()

  // Match millilitres: e.g. "750 mL", "750ML", "750 ml"
  const mlMatch = t.match(/^([\d.]+)\s*ml$/i)
  if (mlMatch) {
    const v = parseFloat(mlMatch[1]!)
    return isFinite(v) ? Math.round(v) : null
  }

  // Match litres: e.g. "1.75 L", "1.75L", "1.75 LITER", "2 LITERS"
  const lMatch = t.match(/^([\d.]+)\s*(?:l|liter|liters|litre|litres)$/i)
  if (lMatch) {
    const v = parseFloat(lMatch[1]!)
    return isFinite(v) ? Math.round(v * 1000) : null
  }

  // Match fluid ounces: e.g. "25.4 FL OZ", "25.4 fl. oz.", "25.4 FLOZ"
  const flOzMatch = t.match(/^([\d.]+)\s*fl\.?\s*oz\.?$/i)
  if (flOzMatch) {
    const v = parseFloat(flOzMatch[1]!)
    return isFinite(v) ? Math.round(v * FL_OZ_TO_ML) : null
  }

  // Match centilitres: e.g. "75 cl", "75CL" (common on imported labels)
  const clMatch = t.match(/^([\d.]+)\s*cl$/i)
  if (clMatch) {
    const v = parseFloat(clMatch[1]!)
    return isFinite(v) ? Math.round(v * 10) : null
  }

  return null
}

/** Compare parsed net contents against commodity fill rules. */
export function compareNetContents(
  labelMl: number,
  applicationMl: number,
  commodity: Commodity,
): { status: Verdict; note: string } {
  // If label and application disagree, it's a mismatch regardless of fill rules.
  if (labelMl !== applicationMl) {
    return {
      status: 'MISMATCH',
      note: `Label net contents (${labelMl} mL) does not match application net contents (${applicationMl} mL).`,
    }
  }

  const ml = labelMl

  switch (commodity) {
    case 'spirits': {
      const allowed = (SPIRITS_FILLS_ML as readonly number[]).includes(ml)
      return allowed
        ? {
            status: 'MATCH',
            note: `${ml} mL is an authorized spirits standard of fill (27 CFR 5.203).`,
          }
        : {
            status: 'MISMATCH',
            note: `${ml} mL is not an authorized spirits standard of fill (27 CFR 5.203).`,
          }
    }

    case 'wine': {
      const inEnum = (WINE_FILLS_ML as readonly number[]).includes(ml)
      // 27 CFR 4.72: containers ≥ 4 L are permitted in even-liter increments.
      const evenLiterAbove4L = ml >= 4000 && ml % 1000 === 0
      if (inEnum || evenLiterAbove4L) {
        return {
          status: 'MATCH',
          note: `${ml} mL is an authorized wine standard of fill (27 CFR 4.72).`,
        }
      }
      return {
        status: 'MISMATCH',
        note: `${ml} mL is not an authorized wine standard of fill (27 CFR 4.72).`,
      }
    }

    case 'malt': {
      // Malt beverages have no regulatory fill enumeration — US-measure parse is sufficient.
      return {
        status: 'MATCH',
        note: `${ml} mL net contents accepted (malt beverages have no fill enumeration).`,
      }
    }
  }
}
