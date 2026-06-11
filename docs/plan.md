# plan.md — architecture summary + sprint table

## Architecture (condensed §2)

Single package, no monorepo. The deterministic comparator (`src/lib/comparator/`) is pure TS with
no DOM/Node APIs, imported by both the SPA and the `/api` functions (Node File Trace bundles it).
The model only extracts structured fields; all verdicts come from the comparator.

- **Client (React SPA):** application-data form, upload + canvas resize/re-encode (≤1568px JPEG,
  strips EXIF/polyglot), per-field results, warning character-diff, timings, batch queue.
- **Server (`/api/verify`):** guards (content-type, byte cap, magic bytes, rate limit) → Claude
  Haiku extraction (temp 0, strict JSON, Zod-validated) → comparator → JSON + timings.
- **Comparator:** normalize, warning canonicalizer+diff, ABV/proof parser, net-contents parser +
  fill enums, verdict ladder. Pure and deterministic.

## Sprint table

| Sprint | Branch                  | Theme                            | Definition of done (summary)                                                      |
| ------ | ----------------------- | -------------------------------- | --------------------------------------------------------------------------------- |
| S0     | `sprint/00-scaffold`    | Scaffold + governance + CI       | lint/typecheck/test green; Vercel preview; governance files verbatim; `v0.1.0`    |
| S1     | `sprint/01-comparator`  | Deterministic comparator (TDD)   | normalize/warning/abv/net-contents/verdict; ≥50 unit tests; all green             |
| S2     | `sprint/02-extract-api` | Extraction API                   | Haiku temp 0, Zod-validated, guards, mocked CI contract tests, timings, <5s smoke |
| S3     | `sprint/03-single-ui`   | Single-label UI                  | accessible upload→verdict flow against mocked then real `/api/verify`             |
| S4     | `sprint/04-batch`       | Batch mode (client-orchestrated) | 200–300 queue, concurrency, pause/cancel, progress, CSV export                    |
| S5     | `sprint/05-polish`      | Polish + docs + deploy           | README, latency table, non-compliant demo, security A grade, prod deploy `v1.0.0` |

Each sprint: one branch, one PR; acceptance criteria = definition of done, plus all CI green,
CHANGELOG updated, sprint log written, docs updated.

> **Environment note (this session):** Codex CLI + OMC are not installed in the remote container,
> so the multi-agent dispatch described in §4 cannot run here. Phase 0 was executed directly by
> Claude Code. Sprints 1–5 either run where the orchestration toolchain is available, or proceed
> with Claude Code implementing per work-order — Miguel decides at the S0→S1 gate.
