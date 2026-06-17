# LabelCheck

> AI-assisted alcohol label verification for COLA review. Vision AI reads the label image;
> deterministic TypeScript decides whether the label matches the application data.

## 1. Problem Statement

LabelCheck helps a TTB reviewer or compliance analyst compare an alcohol beverage label image
against the data in a COLA application: brand name, class or type, ABV, net contents, and the
required Government Health Warning. The app uses vision AI only for extraction, then routes every
`MATCH`, `NEEDS_REVIEW`, or `MISMATCH` verdict through pure, unit-tested comparator code. The goal is
not to replace a reviewer; it is to make mechanical label checks faster, more transparent, and less
error-prone while preserving a clear human review path for uncertainty.

## 2. Demo

- **Live URL:** https://labelcheck-two.vercel.app
- **Demo flow:** enter application data, upload one label, review per-field verdicts and timings, then
  run the same application data through batch mode and export CSV results.
- **Screenshot:** captured in the final PR after the production URL is promoted. The first screen is
  the working verifier, not a marketing page.
- **Non-compliant demonstration:** the fixture plan includes an intentionally edited Government
  Warning label so reviewers can see a deterministic `MISMATCH` without relying on a random bad
  image.

## 3. Quickstart

Requirements:

- Node 20 or newer (`.nvmrc` is the project hint).
- pnpm 10.33.0 (`packageManager` is pinned in `package.json`).
- An OpenAI API key for local live extraction. Unit and contract tests mock the model.

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Set `OPENAI_API_KEY` in `.env.local` before using live verification. Never commit a real key.

Useful commands:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

The development server runs the React app with Vite. `/api/verify` is implemented as a Vercel Node
function and is exercised in tests with mocked LLM responses.

## 4. Architecture

```mermaid
flowchart TD
  Reviewer["Reviewer / compliance analyst"]
  Form["Application data form<br/>brand, class/type, ABV, contents, commodity"]
  Upload["Label upload<br/>JPEG, PNG, or WebP"]
  Resize["Browser canvas resize<br/>JPEG <= 1568px, EXIF stripped"]
  Mode{"Single label<br/>or batch queue"}
  Verify["POST /api/verify<br/>one resized label per request"]
  Schemas["Zod request schemas"]
  Guards["Server guards<br/>JSON content type, magic bytes, 3 MB cap"]
  Extract["extractLabel()<br/>temperature 0, JSON schema"]
  Claude[("GPT-4o-mini vision<br/>structured extraction only")]
  Validate["Zod extraction validation"]
  Comparator["Pure comparator<br/>normalize, warning, ABV, net contents"]
  Result["Per-field verdicts<br/>MATCH / NEEDS_REVIEW / MISMATCH"]
  Csv["Batch progress<br/>pause, cancel, CSV export"]

  Reviewer --> Form --> Upload --> Resize --> Mode
  Mode -->|single| Verify
  Mode -->|batch concurrency 3-5| Verify
  Verify --> Schemas --> Guards --> Extract
  Extract -->|"vision call"| Claude
  Claude -->|"JSON response"| Validate
  Validate --> Comparator --> Result
  Result --> Reviewer
  Result --> Csv
```

The repository is intentionally a single package: React 19 + Vite + TypeScript on the client,
Vercel Node functions under `/api`, and shared domain logic under `src/lib`. The comparator has no
DOM, Node, network, timer, or randomness dependencies, so the same deterministic rules can be tested
in isolation and imported by the serverless function. Batch mode is client-orchestrated: the browser
queues 200-300 files and calls `/api/verify` once per label with bounded concurrency, pause/cancel,
and CSV export from client state.

## 5. Design Decisions & Trade-Offs

- [ADR-0001](docs/adr/0001-single-package.md): one package keeps the take-home simple and lets
  Vercel bundle shared comparator code into `/api` without a workspace boundary.
- [ADR-0002](docs/adr/0002-comparator-pure-ts.md): compliance logic lives in pure TypeScript so it
  is auditable, unit-testable, and free of IO side effects.
- [ADR-0003](docs/adr/0003-extraction-model-pinned-env.md): the primary extraction model is pinned
  by snapshot, with an optional single retry model for aggregate low-confidence extractions.
- [ADR-0004](docs/adr/0004-llm-extracts-code-decides.md): the model never issues a compliance
  verdict. It only returns structured extracted fields and confidence.
- [ADR-0005](docs/adr/0005-client-canvas-reencode.md): client canvas re-encoding reduces image
  tokens, strips metadata/polyglots, and keeps request bodies predictable.
- [ADR-0006](docs/adr/0006-batch-client-orchestrated.md): batch processing stays in the browser for
  this scope, avoiding a premature server queue while still supporting progress, pause, cancel, and
  export.

The main trade-off is throughput versus operational simplicity. A browser queue is enough for the
take-home requirement and keeps deployment small, but a production agency workflow would eventually
want server-side job state, resumability, and object storage.

## 6. The AI Layer, Honestly

GPT-4o-mini is used where it is useful: reading label text from imperfect images. It extracts five
fields and returns confidence for each. It also reports whether the `GOVERNMENT WARNING` prefix
appears in all caps and whether the warning appears bold.

The model is not trusted to decide compliance. The output is Zod-validated, rendered as inert text, and
passed to deterministic comparison functions. If the model returns null, low confidence, malformed
JSON, or a field that cannot be read cleanly, the app routes the result to `NEEDS_REVIEW` instead of
inventing an answer.

Known weak spots:

- Glare, curved bottles, low contrast, motion blur, and partial labels can make text unreadable.
- Small Government Warning type can be legible to a human but uncertain to vision extraction.
- Bold detection from a raster image is best-effort. Unknown bold status becomes `NEEDS_REVIEW`, not
  an automatic failure.
- Multi-panel labels can hide required information outside the uploaded image.
- The app verifies the fields it has been asked to check; it is not a full COLA legal review.

The intentionally non-compliant demo label exercises the most important failure mode: an edited or
punctuation-altered Government Warning must produce a deterministic `MISMATCH`, even if the rest of
the label looks plausible.

## 7. Regulatory Grounding

LabelCheck is a verification aid. The TTB and the current eCFR remain authoritative.

| Check                     | Implementation                                                                                                                                         | Primary grounding                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Brand name and class/type | Text comparison with normalization for ordinary casing, spacing, and quote variants                                                                    | Distilled spirits: 27 CFR Part 5, Subpart E; wine: 27 CFR Part 4, Subpart D/E; malt beverages: 27 CFR Part 7, Subpart E |
| ABV                       | Parses ABV/proof statements, applies commodity-specific tolerances, and prevents tolerance from crossing tax-class boundaries                          | Distilled spirits: 27 CFR 5.65; wine: 27 CFR 4.36; malt beverages: 27 CFR 7.65                                          |
| Net contents              | Parses volume to mL, checks spirits and wine fill enums, and handles malt beverage US-measure statements                                               | Distilled spirits: 27 CFR 5.70 and 5.203; wine: 27 CFR 4.37 and 4.72; malt beverages: 27 CFR 7.70                       |
| Government Warning        | Compares the warning wording character-for-character after punctuation-preserving canonicalization; checks all-caps prefix and best-effort bold signal | 27 CFR 16.21 and 16.22                                                                                                  |

Canonical warning target:

```text
GOVERNMENT WARNING: (1) According to the Surgeon General, women should not drink alcoholic beverages during pregnancy because of the risk of birth defects. (2) Consumption of alcoholic beverages impairs your ability to drive a car or operate machinery, and may cause health problems.
```

## 8. Security

Security posture is documented in [SECURITY.md](SECURITY.md). The short version: uploaded images and
model output are untrusted, secrets stay server-side, and deterministic code owns the verdict.

| STRIDE area            | Control in this repo                                                                                                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spoofing               | The demo does not introduce reviewer accounts, so it avoids pretending to provide identity guarantees it does not have. A production version should add agency SSO before storing reviewer actions.                       |
| Tampering              | Client canvas re-encode strips metadata/polyglots; the server independently validates JSON, image magic bytes, and byte length before calling the model.                                                                  |
| Repudiation            | Responses include per-stage timings and explicit field notes. Production audit logging should add request IDs and reviewer decisions without retaining unnecessary image data.                                            |
| Information disclosure | `OPENAI_API_KEY` is read only in `/api`; no `VITE_` secret is used. Model output is rendered as text, never HTML.                                                                                                         |
| Denial of service      | The API enforces a 3 MB decoded-image cap, bounded model output tokens, Vercel function duration, and one-label-per-request batch behavior. Per-IP rate limiting is the production edge control to verify at deploy time. |
| Elevation of privilege | Text inside images is treated as data, never instructions. The extraction prompt says this explicitly, and the model has no tool capable of changing application state.                                                   |

`vercel.json` sets CSP, HSTS, `nosniff`, `frame-ancestors none`, referrer policy, permissions policy,
and same-origin isolation headers. The securityheaders.com target for the production URL is an A
grade; the concrete scan result belongs in the deploy PR once the final URL exists.

## 9. Testing

The deterministic core is the highest-value test surface:

- `src/lib/comparator/normalize.test.ts` covers text normalization.
- `src/lib/comparator/warning.test.ts` covers the verbatim warning check, casing, bold uncertainty,
  and character diff behavior.
- `src/lib/comparator/abv.test.ts` covers ABV/proof parsing and commodity tolerances.
- `src/lib/comparator/net-contents.test.ts` covers fill-size parsing and allowed-volume rules.
- `src/lib/comparator/comparator.test.ts` covers overall verdict aggregation and golden-style
  scenarios.

The API tests mock the LLM so CI never needs a real key. Component and hook tests cover the
application form, upload dropzone, single-label flow, batch queue, batch progress, result table, and
CSV export. Run the focused test for a changed file first, then finish with:

```bash
pnpm lint
pnpm typecheck
pnpm test
```

The full suite runs **234 tests across 17 files** in under 20 seconds.

## 10. Latency Report

Budget: single-label verification p50 under 5,000 ms. The app reports server timings in every
successful `/api/verify` response (`extractMs`, `compareMs`, `totalMs`). The production p50/p95
numbers are recorded after the Vercel deployment runs a real label batch with the final model key.

| Stage                   |                    Target budget | Instrumentation              |         Production p50 |         Production p95 |
| ----------------------- | -------------------------------: | ---------------------------- | ---------------------: | ---------------------: |
| Client resize/re-encode |                       150-400 ms | Browser timing during upload | deployment run pending | deployment run pending |
| Vercel invocation       |                         30-80 ms | Vercel/request timing        | deployment run pending | deployment run pending |
| Vision extraction       | 2,200-3,200 ms generation target | `extractMs`                  | deployment run pending | deployment run pending |
| Comparator              |                           <30 ms | `compareMs`                  | deployment run pending | deployment run pending |
| Render/update           |                          <150 ms | Browser timing               | deployment run pending | deployment run pending |
| End-to-end              |                    <5,000 ms p50 | `totalMs` plus client timing | deployment run pending | deployment run pending |

CI also includes a smoke path for comparator and handler overhead so local logic does not consume the
latency budget reserved for vision extraction.

## 11. What I'd Do With More Time

- Replace client-only batch orchestration with a server queue, object storage, resumable jobs, and
  Anthropic Batch API support for high-volume back-office runs.
- Add authenticated reviewer accounts, immutable audit logs, and reviewer override notes.
- Build an evidence viewer that links each verdict to the exact extracted text, diff, and CFR rule.
- Add automated eCFR freshness checks for fill-size tables and tolerance constants.
- Add Playwright end-to-end coverage against a deployed preview, including accessibility and
  latency assertions on realistic fixture images.
- Add a human-in-the-loop review queue for `NEEDS_REVIEW` items and exportable correction packets.
- Expand fixture coverage with more label styles, curved bottles, low-light captures, and known bad
  warning variants.

## 12. AI-Assisted Development Disclosure

This repository was built with AI assistance, but the control system is deliberately conventional:
the spec, constitution, task list, ADRs, tests, and code review gates define the work. Codex handled
implementation slices, Claude Code (Opus) reviewed behavior and documentation at each sprint
boundary, and OMC work-order orchestration coordinated the multi-agent workflow. See
`docs/sprints/` for the full dispatch and review log per sprint.

Every compliance-sensitive claim is backed by deterministic code, tests, or cited TTB/eCFR rules.
Miguel reviewed the governing documents and project direction; no AI output is treated as authority
without human review and executable verification.

For a detailed narrative of the research, architecture decisions, and review cycles that shaped this
project, see [Project Notes](docs/project-notes.md).
