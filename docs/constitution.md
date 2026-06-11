# Constitution — non-negotiables (no agent may edit this file)

1. TypeScript strict everywhere. No `any`. No `@ts-ignore` without an inline justification comment.
2. The LLM extracts; deterministic code decides. No compliance verdict from a model, ever.
3. All comparison/business logic is pure functions with unit tests. Logic without tests does not merge.
4. All model calls: temperature 0, strict JSON schema, output validated with Zod before use.
5. Model output and uploaded images are untrusted input. Render as inert text. Never dangerouslySetInnerHTML.
6. Secrets server-side only. Never a VITE_-prefixed secret. Never commit .env.
7. Conventional Commits. One logical change per commit. No commit > 300 changed lines of hand-written code (generated files — lockfiles, scaffolds, fixtures — are exempt but must be isolated in their own commit).
8. No agent commits to main. No agent merges a PR. No agent edits this file or branch protection.
9. Every task has an ID in docs/tasks.md before work starts. No task ID, no work.
10. Latency budget: single-label verify p50 < 5,000 ms. Any change that regresses it requires an ADR.
11. Accessibility floor: 18px body, 44px targets, WCAG 2.2 AA contrast, icon+text+color for all statuses.
12. When uncertain, stop and ask in the PR description rather than guessing scope.
