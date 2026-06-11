# spec.md — LabelCheck (condensed §1–2 of PROJECT-SPEC)

> Source of truth is the uploaded PROJECT-SPEC.md. This is the condensed, in-repo copy.

## Mission

Build **LabelCheck** — an AI-powered web app that verifies alcohol beverage label images
against COLA application data, for a TTB-themed take-home. Working repo: `alcohol-label-verifier`.

An agent enters/selects application data — brand name, class/type, ABV, net contents — and uploads
one or more label images. The app extracts the label's fields with Claude vision, compares them
against the application data with **deterministic code**, and renders a per-field verdict:
`MATCH`, `NEEDS_REVIEW`, or `MISMATCH`, plus a verbatim Government Health Warning check.

### Hard requirements

1. Verify: brand name, class/type, ABV, net contents, government warning.
2. Government warning must match **word-for-word**, with "GOVERNMENT WARNING" in capitals (bold
   check is best-effort → NEEDS_REVIEW, never auto-fail).
3. Results in **under 5 seconds** per label (p50; show timing in UI).
4. UI usable by a 73-year-old with minimal tech comfort (large text/buttons, plain language, one
   primary action per screen).
5. Batch mode: 200–300 labels with progress and exportable results.
6. Graceful handling of imperfect images (glare/angle) → degrade to NEEDS_REVIEW with explanation,
   never a silent wrong answer.
7. Deliverables: GitHub repo with full docs + deployed URL on Vercel.

### Design philosophy (non-negotiable)

The LLM **extracts**; deterministic code **decides**. No compliance verdict is ever produced by the
model. All comparison logic is pure, unit-tested TypeScript.

## Architecture

```
Agent → React 19 SPA (Vite + Tailwind/USWDS tokens)
  → client canvas resize/re-encode to JPEG ≤1568px
  → POST /api/verify per label → Vercel Node function (iad1)
      → Claude Haiku vision extraction (temp 0, JSON schema)
      → src/lib/comparator (pure TS) → per-field verdicts
      → JSON + per-stage timings → SPA
  → batch: client-side queue, concurrency 3–5, AbortController
```

**Stack:** React 19 + TypeScript (strict) + Vite + Tailwind · Vercel serverless functions (Node,
`/api`) · Anthropic SDK (`ANTHROPIC_MODEL ?? "claude-haiku-4-5-20251001"`) · Vitest · pnpm · single
package.

**Latency budget (p50 < 5,000 ms):** client resize 150–400 · invoke 30–80 · Claude TTFT ~750–950 ·
generation (≤300 output tokens) 2,200–3,200 · comparison <30 · render <150. Prompt caching is
opportunistic, never relied upon for the 5s target.

See `docs/adr/` for the recorded decisions (ADR-0001…0006).
