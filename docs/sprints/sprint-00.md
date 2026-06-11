# Sprint 00 — Scaffold + governance + CI

Branch (spec): `sprint/00-scaffold` · Branch (this session): `claude/session-initiation-ljw4ou`

## Goal

Execute the Phase 0 bootstrap (PROJECT-SPEC §7): a building, linting, tested scaffold with all
governance files verbatim, CI workflows, security docs, and the comparator skeleton — then halt at
each `[HUMAN]` gate.

## Environment reality (recorded)

- Remote container: Node 22, pnpm 10, npm registry reachable, tmux present.
- `codex` and `omc` are **not installed** → the §4 multi-agent dispatch cannot run in this session.
  Phase 0 was executed directly by Claude Code, as the spec prescribes. The Sprint 1–5 dispatch
  decision is deferred to Miguel at the S0→S1 gate (see docs/plan.md note).
- `ANTHROPIC_API_KEY` is not set in the container; it is only needed at runtime (Vercel) and is not
  required for the bootstrap.

## Bootstrap log (one conventional commit per step)

| Step | Commit                                           | Status                             |
| ---- | ------------------------------------------------ | ---------------------------------- |
| 1    | chore: scaffold vite react-ts app                | done                               |
| 2    | chore: configure lint, format, test              | done                               |
| 3    | chore: add tailwind with uswds-derived tokens    | done                               |
| 4    | chore: enforce conventional commits              | done                               |
| 5    | docs: add governance and spec docs               | done                               |
| 6    | feat: add api scaffolding and vercel config      | pending                            |
| 7    | feat: add comparator skeleton with failing tests | pending                            |
| 8    | chore: add test fixtures                         | `[HUMAN]` — Miguel supplies labels |
| 9    | ci: add github actions                           | pending                            |
| 10   | docs: add security policy and well-known         | pending                            |
| 11   | docs: add readme skeleton and pr template        | pending                            |
| 12   | chore: connect vercel                            | `[HUMAN]` — link repo + env var    |
| 13   | enable branch protection on main + tag v0.1.0    | `[HUMAN]`                          |

## Acceptance (definition of done)

- `pnpm lint && pnpm typecheck && pnpm test` green locally and in CI.
- Vercel preview deploys.
- All governance files (§6) present verbatim.
- Branch protection on; tag `v0.1.0`.

## Notes

This log is updated as the remaining bootstrap steps land.
