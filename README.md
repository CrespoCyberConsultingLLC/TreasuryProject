# LabelCheck

> Verify alcohol beverage label images against COLA application data. The LLM **extracts**;
> deterministic code **decides**. <!-- TODO(S5): tighten one-line problem statement. -->

<!-- README is filled in during Sprint 5 (PROJECT-SPEC §8). Sections are stubbed with TODOs. -->

## 1. Problem statement

TODO(S5): one-paragraph problem statement (TTB COLA label verification).

## 2. Demo

- **Live URL:** TODO(S5) — Vercel production deployment.
- **Screenshot:** TODO(S5).

## 3. Quickstart

```bash
pnpm install
cp .env.example .env.local   # add a real ANTHROPIC_API_KEY locally (never commit it)
pnpm dev
```

- Node: see `.nvmrc` (20+). Package manager: pnpm.
- `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm build`.

## 4. Architecture

TODO(S5): embed the mermaid diagram from PROJECT-SPEC §2 + prose. See `docs/spec.md`,
`docs/plan.md`.

## 5. Design decisions & trade-offs

See `docs/adr/`. Central decision: **LLM extracts, code decides** (ADR-0004). TODO(S5): expand.

## 6. The AI layer, honestly

TODO(S5): where it fails (glare, bold detection), confidence routing to human review, the
intentionally non-compliant fixture demo.

## 7. Regulatory grounding

TODO(S5): 27 CFR 4 / 5 / 7 / 16 citations; canonical Government Warning (see
`src/lib/comparator/constants.ts`).

## 8. Security

TODO(S5): STRIDE-lite table; securityheaders.com grade; rate limiting; image validation;
prompt-injection handling. See `SECURITY.md`.

## 9. Testing

TODO(S5): comparator suite overview; `pnpm test`. The deterministic core is pure and
unit-tested (constitution §3).

## 10. Latency report

TODO(S5): measured p50/p95 table, per-stage, from a real batch run. Budget: p50 < 5,000 ms
(constitution §10).

## 11. What I'd do with more time

TODO(S5): production batch path (server queue + blob storage + Anthropic Batch API), etc.

## 12. AI-assisted development disclosure

TODO(S5): Codex implemented, Claude reviewed, OMC orchestrated; spec / constitution / ADRs
authored and every line reviewed by Miguel — framed as the quality-control system.
