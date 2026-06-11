# ADR-0002: Comparator is pure TypeScript in src/lib/comparator/

- Status: Accepted
- Date: 2026-06-11

## Context

The compliance decision must be deterministic, auditable, and reusable on both client and server.

## Decision

The comparator lives in `src/lib/comparator/` as pure TypeScript: no DOM, no Node APIs, no `fetch`,
no `Date.now` side effects. It is imported by both the SPA and the `/api` functions. Purity is
enforced in the ESLint config (`no-restricted-globals` on that path).

## Consequences

- Fully unit-testable in a node environment, no mocks for the core logic.
- Same verdict logic runs client- and server-side, eliminating drift.
- Any impurity (timers, randomness, I/O) is a lint error and a review blocker.
