# Sprint 4 — Batch Mode

**Branch:** `sprint/04-batch`
**Theme:** Client-orchestrated batch verification for 200–300 labels.

## Task outcomes

| Task  | Deliverable                                 | Tests | Status |
| ----- | ------------------------------------------- | ----- | ------ |
| S4-01 | Batch queue hook (`src/hooks/use-batch.ts`) | 9     | Done   |
| S4-02 | Batch progress (`src/components/`)          | 5     | Done   |
| S4-03 | CSV export (`src/lib/export/csv.ts`)        | 6     | Done   |
| S4-04 | Batch UI wiring in App.tsx                  | 6     | Done   |
| S4-05 | Sprint log + CHANGELOG                      | —     | Done   |

**Total tests at sprint end:** 234

## Key decisions

- **Client-orchestrated concurrency:** Batch queue runs in the browser with configurable
  concurrency (default 3, max from `BATCH_CONCURRENCY` env). Each item calls the same
  `/api/verify` endpoint as single-label mode — no separate batch API needed.
- **Pause/resume/cancel:** `AbortController` per item, global pause flag stops dispatching
  new items while in-flight complete. Cancel aborts all in-flight immediately.
- **CSV export as pure function:** `exportBatchResultsCsv()` is a pure string builder with
  RFC 4180 escaping. Browser download via Blob URL + hidden anchor click.
- **Codex CLI for implementation:** S4-01 through S4-04 dispatched via `codex exec`
  (non-interactive mode). Codex sandbox couldn't run Vitest (spawn EPERM) but all tests
  verified locally.

## What's next (Sprint 5)

Polish + docs + deploy: README, latency table, non-compliant demo, security grade, prod deploy.
