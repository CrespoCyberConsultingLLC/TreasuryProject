# ADR-0006: Batch mode is client-orchestrated

- Status: Accepted
- Date: 2026-06-11

## Context

Batch mode must handle 200–300 labels. Vercel's 4.5 MB body limit makes a monolithic multi-image
POST impossible, and native EventSource is GET-only, so a streaming server endpoint is awkward.

## Decision

The browser owns the batch. It queues files and calls `/api/verify` per label with bounded
concurrency (3–5, configurable), retries with exponential backoff + jitter on 429/5xx, owns
pause/cancel via `AbortController`, and exports CSV from client state. There is no server batch
endpoint.

## Consequences

- No platform body-limit problem; each request is one resized label.
- Progress, pause/cancel, and cost estimation are all client-side and responsive.
- The production path (server queue + blob storage + Anthropic Batch API) is documented in the
  README under "with more time".
