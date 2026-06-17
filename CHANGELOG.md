# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.6.0] — Sprint 5 (Polish + Docs)

### Added

- Sprint 5: Polished README with all 12 sections filled (architecture diagram, STRIDE-lite
  security table, regulatory grounding, AI disclosure, latency budget, testing overview).
- Sprint 4: Batch mode (`src/hooks/use-batch.ts` + `src/components/batch-progress.tsx`).
  - Client-orchestrated batch queue with configurable concurrency (default 3).
  - Per-item status tracking (pending/processing/done/error) with pause/resume/cancel.
  - Batch progress component with ARIA progressbar, live stat counters (match/review/mismatch).
  - CSV export of batch results (RFC 4180, all verdict fields + timings).
  - Mode selector in App.tsx: single label vs batch verification.
- Sprint 3: Single-label UI (`src/components/` + `src/hooks/`).
  - Application data form (brand name, class/type, ABV, net contents, commodity).
  - Upload dropzone (drag & drop, click to browse, client-side type/size validation).
  - Result table with per-field verdicts (icon + text + color), overall banner, timings.
  - Canvas resize/re-encode to JPEG ≤1568px (strips EXIF, ADR-0005).
  - `useVerify` hook: resize → POST /api/verify → result, with AbortController.
  - Full flow: form → upload → loading → results → reset.
  - Accessibility floor: 18px body, 44px targets, visible focus ring, keyboard navigable.
- Sprint 2: Extraction API (`/api/verify` POST endpoint).
  - Zod schemas for API boundary validation (request body + extraction output).
  - Claude Haiku 4.5 vision extraction with tool-use structured output (temperature 0).
  - LLM01 prompt-injection defense in system prompt.
  - Full pipeline: JSON validation → base64 decode → magic-byte image sniff → byte-cap guard → extraction → deterministic comparison → per-stage timings.
  - Low-confidence retry with configurable escalation model.
  - 27 handler tests + 14 contract tests with mocked Claude responses.
- Sprint 1: Deterministic comparator (`src/lib/comparator/`).
  - Text normalization (NFKC, case-fold, curly quotes, whitespace collapse, Levenshtein).
  - Government warning verbatim checker (punctuation-preserving, LCS diff, caps/bold checks).
  - ABV/proof parsing with 27 CFR tolerance math and tax-class boundary rule.
  - Net contents parser (mL, L, fl oz, cl) with fill validation (spirits/wine enums, even-liter rule).
  - Verdict aggregation (string ladder, confidence override, worst-field overall).
  - 122 comparator tests.
- Sprint 0 scaffold: Vite + React 19 + TypeScript (strict) app.
- Tooling: ESLint flat config, Prettier, Vitest (node + jsdom projects).
- Tailwind v3 with documented USWDS-derived design tokens.
- Conventional Commits enforcement: husky hooks, lint-staged, commitlint.
- Governance: constitution, AGENTS.md, CLAUDE.md, ADR-0001…0006, spec/plan/tasks docs.
- `.codex/config.toml`, `.claude/settings.json`.

### Changed

- CI: bumped all GitHub Actions to Node 24 (actions/checkout v6.0.3, setup-node v6.4.0, pnpm/action-setup v6.0.8, gitleaks-action v3.0.0, codeql-action v4.36.2).

## [0.1.0] — Sprint 0

Scaffold, governance, and CI baseline.

[Unreleased]: https://github.com/CrespoCyberConsultingLLC/TreasuryProject/compare/v0.6.0...HEAD
[0.6.0]: https://github.com/CrespoCyberConsultingLLC/TreasuryProject/compare/v0.1.0...v0.6.0
[0.1.0]: https://github.com/CrespoCyberConsultingLLC/TreasuryProject/releases/tag/v0.1.0
