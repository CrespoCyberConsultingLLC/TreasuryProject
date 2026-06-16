# Sprint 3 — Single-Label UI

**Branch:** `sprint/03-single-ui`
**Theme:** Accessible upload→verdict flow for single-label verification.

## Task outcomes

| Task  | Deliverable                                  | Tests | Status |
| ----- | -------------------------------------------- | ----- | ------ |
| S3-01 | Canvas resize (`src/lib/image/resize.ts`)    | 8     | Done   |
| S3-02 | Application form (`src/components/`)         | 4     | Done   |
| S3-03 | Upload dropzone (`src/components/`)          | 7     | Done   |
| S3-04 | Result table (`src/components/`)             | 6     | Done   |
| S3-05 | App.tsx wiring + useVerify hook              | 5     | Done   |
| S3-06 | Accessibility audit + sprint log + CHANGELOG | —     | Done   |

**Total tests at sprint end:** 208

## Key decisions

- **State machine in App.tsx:** Four states (`form` → `upload` → `results` → `error`) managed with
  `useState`. No external state library — the flow is linear and simple.
- **Canvas re-encode as security layer:** All uploads re-encoded to JPEG via canvas before POST.
  Strips EXIF/polyglot payloads client-side (server re-validates independently per ADR-0005).
- **AbortController in useVerify:** In-flight requests cancelled on reset or component unmount.
  Prevents stale results from appearing after the user resets.
- **Accessibility floor met:** 18px base type, 44px touch targets, 3px focus ring, keyboard-
  operable dropzone (role="button", Enter/Space), icon + text + color for all verdicts.

## What's next (Sprint 4)

Batch mode: client-orchestrated queue for 200–300 labels with progress, concurrency, pause/cancel,
and CSV export.
