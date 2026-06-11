# ADR-0005: Client-side canvas re-encode to JPEG

- Status: Accepted
- Date: 2026-06-11

## Context

We need labels small enough to hit the latency budget and the Vercel body limit, and we must avoid
forwarding hostile image payloads (EXIF, polyglots) to the server and model.

## Decision

In the browser, re-encode every upload through a canvas to JPEG at ≤1568px (≈1,500 image tokens),
quality ~85. This is both a performance control and a security control: canvas re-encode strips EXIF
and polyglot payloads. The server independently re-validates (magic bytes, byte cap) — client checks
are UX, server checks are the security boundary.

## Consequences

- Smaller, predictable payloads → faster extraction, fewer 413s.
- Metadata/polyglot stripping before anything leaves the browser.
- The server never trusts client validation; it re-sniffs magic bytes and enforces `MAX_IMAGE_BYTES`.
