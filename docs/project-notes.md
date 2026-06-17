# Project Notes — LabelCheck (TTB/COLA Alcohol Label Verification)

## How I Thought Through This

---

### Where It Started

This began as a take-home interview assessment — a URL, a set of stakeholder interview notes, and a deliberate ambiguity. The instructions were sparse by design: build an AI-powered app that verifies alcohol label images against COLA application data, host it, and document it well. No stack requirements. No architecture guidance. The gaps were the test.

My first move was to slow down and actually read the problem. Not just what they asked for, but what the stakeholder notes were hiding — requirements buried in narrative, like Dave's "you need judgment" comment pointing to a fuzzy-match requirement, Jenny's government warning insight signaling a verbatim exact-match requirement, Sarah's five-second demand written as a throwaway line. I treated the brief like a threat intelligence report: the signal was in what they said sideways, not what they said directly.

---

### The Architecture Decision That Shaped Everything

The instinct most candidates follow is to hand the image and the application data to the model and ask it to judge pass/fail. It mostly works in a demo. It falls apart under scrutiny because there's no audit trail, no tolerance math, and no deterministic answer you can defend.

My core design decision — and the one I kept coming back to throughout planning — was this: **the LLM extracts, deterministic code decides**. Claude vision reads the label and returns structured fields. A pure TypeScript comparator runs the actual compliance checks using CFR-grounded tolerances (plus/minus 0.3 ABV for spirits, verbatim punctuation-preserving comparison for the government warning, the 27 CFR 5.203 fill enums). This isn't just cleaner architecture — it's the only defensible design for a compliance tool. I can unit-test every comparator decision. I can't unit-test a model's opinion.

That one principle drove every downstream choice: why the vision model extracts but doesn't judge, why the confidence tier routes to human review instead of auto-failing on uncertainty, why the government warning check is a separate function with its own canonicalizer that deliberately preserves punctuation.

---

### Research Before Code

I didn't start building. I started researching — and kept pushing deeper than I originally planned.

The first pass covered the COLA process itself: what TTB agents actually review, the exact statutory government warning text (27 CFR 16.21/16.22), ABV tolerance rules by commodity, standards of fill. This grounded the comparator before a line of code existed. The canonical warning string went straight into constants.ts as a non-editable constant because the spec explicitly required it to be exact — a missing comma is a regulatory violation.

The second pass went into multi-agent orchestration: how to use Claude OMC as the conductor, Codex CLI as the implementation worker, and Claude Code as the automated PR reviewer. I wanted full AI orchestration without losing control. The key insight from research was that cross-model review catches more than self-review — having a different model family review the code that was implemented eliminates the sycophancy problem. Codex writes; Claude reviews; I merge. That's the chain.

Then I pushed further into sprint discipline, DevSecOps pipeline design, senior-friendly UX grounded in evidence (WCAG 2.2 AA, USWDS tokens, NIA guidelines), and finally protection at the platform layer — HTTP security headers, client-side image sanitization, and the STRIDE-lite threat model. Each layer of research produced another layer of the spec.

---

### My Worries — Real Ones

**Losing control to the agents.** This was my biggest concern, stated directly. When you run full AI orchestration you can end up with a pile of working code you don't understand and can't defend in a walkthrough. My answer was the control architecture: five governance files, branch protection as a physical backstop, and a rule that no agent can start work without a task ID in tasks.md. The agents control the keystrokes; I control the documents and the gates.

**Not being a career software developer.** I'm a security practitioner. My background is DoD security operations, detection engineering, cloud security. I've shipped code, but I don't sit in rooms where software architecture gets defended. My worry was that the walkthrough would expose that gap. Working through it, I realized the framing was wrong: this project, narrated correctly, is a detection pipeline with a UI. The comparator is detection logic with tested thresholds. The confidence routing is alert triage. The whole architecture is about making an untrusted sensor's output auditable before acting on it. That's not developer talk — that's the security engineering frame, and it's actually a stronger position than most developers can take for a compliance tool.

**Everyone has AI now.** I raised this directly: if the tool is available to every candidate, what's the differentiation? The honest answer I arrived at: AI converges to the median unless you steer it with specifics. The differentiation moved from writing code to knowing what to build and why. Real COLA registry fixtures collected and tested, measured latency numbers from actual runs, a fixture deliberately built to fail — those can't be prompted into existence in an afternoon. And the walkthrough breaks the equalizer anyway: a candidate who pasted AI output can't survive twenty minutes of "why plus/minus 0.3 and not plus/minus 0.5."

---

### The Review Cycles That Changed the Spec

I ran the spec through two review passes before touching Phase 0. This turned out to be the most valuable part of the planning process.

**First review caught:**

- Batch mode was fundamentally broken. A POST with 200-300 base64 images would exceed Vercel's 4.5 MB request body limit before the function could even run. Native EventSource is GET-only, so SSE from a POST wasn't valid either. The entire S4 design had to change: batch became client-orchestrated, the browser queues files and calls `/api/verify` per label, and pause/cancel lives in AbortController. Simpler, more reliable, and actually easier to demo.
- The spirits fill constants were a subset of the current 27 CFR 5.203 list. Using them would have created false mismatches on valid labels — a regulatory data bug with no visible error.
- My general text normalizer would have eaten punctuation in the government warning comparison — the very punctuation needed to catch a missing comma violation. The warning needs its own canonicalizer that preserves punctuation.

**Second review caught:**

- The wine >= 4 L even-liter rule wasn't executable. `WINE_FILLS_ML.includes(value)` would silently reject a valid 4L or 5L wine container. Added the explicit `value >= 4000 && value % 1000 === 0` branch with tests.
- Base64 math was wrong: a 4 MB decoded image becomes ~5.33 MB encoded, which is already over Vercel's platform limit. Corrected to a 3 MB decoded cap so encoded JSON stays under 4.25 MB.
- The CSP header had a `csp-report` endpoint in the repo structure but wasn't wired into the `report-uri` directive — a dead endpoint.

Two review cycles, no code written, three deploy-breaking issues caught. The spec that came out the other end is buildable without surprises.

---

### What I Want This Project to Demonstrate

Not that I can build a React app — I can, but that's table stakes. What I want a reviewer to see:

- **Judgment:** I read the brief carefully, understood the real requirements, and made architecture decisions that hold up under scrutiny.
- **Domain diligence:** Real CFR citations, real tolerance math, real test data from the public COLA registry.
- **Security thinking applied to the product, not bolted on:** STRIDE, input validation at the boundary, rate limiting on a paid endpoint, image sanitization as both perf and security, and an honest threat model.
- **Control over AI tooling:** a spec-driven, sprint-based, multi-agent workflow with gates I own, not a vibe-coded demo.
- **Honest failure documentation:** the non-compliant fixture, the confidence routing to human review, the bold-detection caveat. The tool knows what it doesn't know.

The closest thing to a one-line summary: I built the thing a government compliance agency could actually put in front of an agent — not a demo that impresses until someone uploads an unusual label.

---

_Planning and research conducted with Claude (claude.ai). Architecture, spec, governance files, and all design decisions authored by me. Every agent instruction, ADR, and sprint acceptance criterion represents my judgment — the AI was my engineering partner, not my ghostwriter._
