# ADR-0004: LLM extracts, code decides

- Status: Accepted
- Date: 2026-06-11

## Context

This is a compliance tool. A verdict produced by a probabilistic model is neither auditable nor
defensible, and can be silently wrong.

## Decision

The model's only job is to extract structured fields from the label image (with per-field
confidence). Every `MATCH`/`NEEDS_REVIEW`/`MISMATCH` verdict is produced by pure, unit-tested
deterministic code in the comparator. No verdict ever comes from the model.

## Consequences

- Every verdict traces to a specific rule and test (auditability).
- Model output is untrusted input: Zod-validated, rendered inert, never executed as instructions.
- Improving accuracy means improving extraction quality and comparator rules — separable concerns.
