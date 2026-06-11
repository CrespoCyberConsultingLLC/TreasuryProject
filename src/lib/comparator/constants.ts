/** 27 CFR 16.21 — verbatim. Do not edit. Comparison target for the warning check. */
export const GOVERNMENT_WARNING =
  'GOVERNMENT WARNING: (1) According to the Surgeon General, women should not drink ' +
  'alcoholic beverages during pregnancy because of the risk of birth defects. ' +
  '(2) Consumption of alcoholic beverages impairs your ability to drive a car or ' +
  'operate machinery, and may cause health problems.'

/** 27 CFR 5.203 — authorized spirits standards of fill (mL), per the Jan 2025 final rule.
 *  VERIFY against current eCFR at build time (S1 task includes an eCFR check). */
export const SPIRITS_FILLS_ML = [
  3750, 3000, 2000, 1800, 1750, 1500, 1000, 945, 900, 750, 720, 710, 700, 570, 500, 475, 375, 355,
  350, 331, 250, 200, 187, 100, 50,
] as const

/** 27 CFR 4.72 — authorized wine standards of fill (mL), per the Jan 2025 final rule
 *  (plus >=4 L permitted in even liters). VERIFY against current eCFR at build time. */
export const WINE_FILLS_ML = [
  3000, 2250, 1800, 1500, 1000, 750, 720, 700, 620, 600, 568, 550, 500, 473, 375, 360, 355, 330,
  300, 250, 200, 187, 180, 100, 50,
] as const

/** ABV tolerances (percentage points). Wine: ±1.5 (≤14%), ±1.0 (>14%) — 27 CFR 4.36,
 *  subject to tax-class boundary rule (tolerance may not cross a class boundary). */
export const ABV_TOLERANCE = { spirits: 0.3, malt: 0.3 } as const
