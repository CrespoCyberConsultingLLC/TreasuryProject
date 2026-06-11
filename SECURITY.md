# Security Policy

LabelCheck is a TTB label-verification demo. It handles uploaded label images and calls
the Anthropic API server-side. Security is a first-class concern (see `docs/constitution.md`).

## Reporting a vulnerability

Email **crespocyberconsulting@gmail.com** with a description, reproduction steps, and impact.
Please do not open a public issue for a security report. We aim to acknowledge within 5 business
days. A machine-readable contact is published at `/.well-known/security.txt`.

## Supported versions

The latest `main` deployment is the only supported version during this take-home.

## Security model (summary)

- **LLM-extracts / code-decides** (ADR-0004): no compliance verdict ever comes from the model.
- **Untrusted input:** uploaded images and model output are treated as data, never instructions
  (LLM01). Model output is Zod-validated and rendered inert — no `dangerouslySetInnerHTML`.
- **Image validation:** client re-encodes via canvas (strips EXIF/polyglots, ADR-0005); the server
  independently re-validates magic bytes (JPEG/PNG/WebP only; SVG rejected) and enforces a byte cap.
- **Secrets:** `ANTHROPIC_API_KEY` is read only server-side in `/api`. Never a `VITE_`-prefixed
  secret; `.env` is never committed.
- **Headers:** strict CSP, HSTS, nosniff, frame-ancestors none, and related headers are set in
  `vercel.json`; CSP violations report to `/api/csp-report`.
- **Abuse limits:** per-IP rate limiting plus hard caps (max bytes, concurrency, request timeout)
  guard the paid endpoint (LLM10).

## Supply chain

- All GitHub Actions are pinned to full commit SHAs; Dependabot maintains npm + actions weekly.
- CI runs gitleaks (full history), semgrep, CodeQL, and a zizmor workflow audit.
