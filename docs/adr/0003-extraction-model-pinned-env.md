# ADR-0003: Extraction model pinned by snapshot, env-driven

- Status: Accepted
- Date: 2026-06-11

## Context

Reproducible compliance results require a fixed model. We also want a single, controlled escalation
path for low-confidence extractions without unbounded cost.

## Decision

- Primary model: `ANTHROPIC_MODEL=claude-haiku-4-5-20251001` (pinned snapshot).
- Retry model: `ANTHROPIC_RETRY_MODEL=claude-sonnet-4-6`, used for a single env-flagged retry on
  aggregate-low-confidence only.
- Both default in code to the pinned snapshots; env can override for ops, never to an unpinned alias.

## Consequences

- Reproducible extraction behavior across runs.
- Cost is bounded: at most one Sonnet retry, only when confidence is aggregate-low and the flag is on.
- Model upgrades are deliberate (change the pinned snapshot + re-verify fixtures), not silent.
