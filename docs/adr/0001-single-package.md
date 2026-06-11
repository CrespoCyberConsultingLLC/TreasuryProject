# ADR-0001: Single package, not a monorepo

- Status: Accepted
- Date: 2026-06-11

## Context

LabelCheck is one deployable: a Vite SPA plus Vercel serverless functions in `/api`. The
comparator core must be importable by both.

## Decision

Use a single npm package (pnpm), no monorepo. Vercel's Node File Trace bundles `src/lib` imports
into the `/api` functions automatically, so shared code needs no separate package boundary.

## Consequences

- Simpler tooling, one lockfile, one CI matrix.
- The comparator lives in `src/lib/comparator/` and is imported directly by `/api` (see ADR-0002).
- If the API later needs independent deploy/versioning, revisit with a workspace split.
