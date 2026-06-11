# Tasks

Format: every task MUST have all five fields before dispatch.

> Per PROJECT-SPEC §7: the full S1 work-orders are populated after Miguel's go-ahead at the
> S0→S1 gate. Below is the work-order format and the S1-01 example (§6.5).

## TASK-S1-01: normalize.ts

- Scope: implement text normalization utilities per spec §5/S1.
- Acceptance: case-fold; whitespace collapse; curly→straight quotes; NFKC; 8+ unit tests.
- Allowed files: src/lib/comparator/normalize.ts, src/lib/comparator/normalize.test.ts
- Depends on: —
- Verify: `pnpm test src/lib/comparator/normalize.test.ts`

## TASK-S1-02: warning.ts (canonical string lives in constants.ts — see §9 of PROJECT-SPEC)

- Scope: warning-specific canonicalizer + character-level diff + caps/bold checks.
- Acceptance: preserves all punctuation; canonical comparison; UI diff; deterministic caps check
  on "GOVERNMENT WARNING"; bold uncertainty → NEEDS_REVIEW (never auto-fail); any wording/
  punctuation deviation → MISMATCH.
- Allowed files: src/lib/comparator/warning.ts, src/lib/comparator/warning.test.ts
- Depends on: TASK-S1-01
- Verify: `pnpm test src/lib/comparator/warning.test.ts`

## TASK-S1-03: abv.ts

- Scope: parse ABV/proof statements; tolerance math per commodity; proof cross-check.
- Acceptance: parse "45% ALC./VOL.", "ALC. 45% BY VOL.", "90 PROOF"; tolerances spirits ±0.3,
  malt ±0.3, wine ±1.5 (≤14%)/±1.0 (>14%); tax-class boundary rule; proof = 2×ABV cross-check.
- Allowed files: src/lib/comparator/abv.ts, src/lib/comparator/abv.test.ts
- Depends on: TASK-S1-01
- Verify: `pnpm test src/lib/comparator/abv.test.ts`

## TASK-S1-04: net-contents parser + fill constants

- Scope: parse net contents to mL; validate against fill enums (constants.ts).
- Acceptance: spirits vs SPIRITS_FILLS_ML; wine vs WINE_FILLS_ML OR ≥4000 mL divisible by 1000
  (27 CFR 4.72 even-liter); malt US-measure parse, no fill enum.
- Allowed files: src/lib/comparator/net-contents.ts, src/lib/comparator/net-contents.test.ts
- Depends on: TASK-S1-01
- Verify: `pnpm test src/lib/comparator/net-contents.test.ts`

## TASK-S1-05: verdict aggregation (comparator.ts)

- Scope: per-field verdict ladder + overall = worst field.
- Acceptance: exact→MATCH; normalized→MATCH w/ note; Levenshtein ≤2 on ≥5-char strings→NEEDS_REVIEW;
  any edit distance on <5-char strings→MISMATCH; low confidence/null overrides equality→NEEDS_REVIEW.
- Allowed files: src/lib/comparator/comparator.ts, src/lib/comparator/comparator.test.ts
- Depends on: TASK-S1-01..04
- Verify: `pnpm test src/lib/comparator/comparator.test.ts`

## TASK-S1-06: integration tests

- Scope: end-to-end comparator scenarios from golden fixtures.
- Acceptance: ≥50 total unit tests incl. the §5/S1 enumerated cases all green.
- Allowed files: src/lib/comparator/\*.test.ts
- Depends on: TASK-S1-01..05
- Verify: `pnpm test src/lib/comparator`
