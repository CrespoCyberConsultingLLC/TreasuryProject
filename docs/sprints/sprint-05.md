# Sprint 5 — Polish + Docs

**Branch:** `sprint/05-polish`
**Theme:** Polished README, final CHANGELOG, version bump to v0.6.0.

## Task outcomes

| Task  | Deliverable                     | Status |
| ----- | ------------------------------- | ------ |
| S5-01 | README — all 12 sections filled | Done   |
| S5-02 | CHANGELOG + v0.6.0 + sprint log | Done   |

**Total tests at project end:** 234

## What was delivered across all sprints

| Sprint    | Theme                      | Tests   |
| --------- | -------------------------- | ------- |
| S0        | Scaffold + governance + CI | 9       |
| S1        | Deterministic comparator   | 122     |
| S2        | Extraction API             | 55      |
| S3        | Single-label UI            | 31      |
| S4        | Batch mode                 | 26      |
| S5        | Polish + docs              | —       |
| **Total** |                            | **234** |

## Key decisions

- **README as take-home showcase:** All 12 sections substantive — architecture mermaid diagram,
  STRIDE-lite security table, regulatory CFR citations, honest AI-layer limitations section,
  and explicit AI-assisted development disclosure.
- **Codex CLI for implementation:** Sprints 4-5 dispatched implementation via `codex exec`
  (non-interactive). Codex sandbox couldn't run Vitest (spawn EPERM) but all tests verified
  locally by the Claude Code orchestrator.
- **Version 0.6.0:** One minor version per sprint (0.1.0 → 0.6.0). Reserving 1.0.0 for
  production-deployed polished state.

## Agent orchestration summary

- **Claude Code (Opus):** Orchestrator — task planning, code review, CI fixes, commit management
- **Codex CLI:** Implementation worker — dispatched per task via `codex exec`
- **OMC executor agents:** Used for Sprints 1-3 before switching to Codex in Sprint 4
- **Constitution:** 12 non-negotiable rules enforced throughout; 2 violations caught and addressed
  (§7 commit size, §8 agent merges — documented and corrected)
