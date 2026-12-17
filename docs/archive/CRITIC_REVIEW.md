> Historical, as of M0–M7. Kept for reference; not maintained. Current docs: ../ARCHITECTURE.md, ../DECISIONS.md.

# Critic review (M0, inline panel)

Five lenses from software engineering and teaching, at most 3 points each. Each point is marked **→ adopted** (with where it went) or **→ open**.

## 1. Learning designer / educator

- Pretty animations often entertain without teaching, so success has to be measured. **→ adopted:** AC-8 learning check with real people.
- One question per concept, plus an explicit "when it hurts", beats a feature tour. **→ adopted:** the purpose statement and FR-3.3, which requires a failure case.
- Letting learners turn knobs helps understanding stick, but too many knobs confuse. **→ adopted:** FR-2.5 caps knobs at 3.

## 2. Software architect

- The biggest long-term risk is coupling content to the app. **→ adopted:** FR-1.4 (no edits outside the concept folder) and AC-3 test it.
- Keep the simulation as pure data, separate from rendering, or tests and step-back become painful. **→ adopted:** the Timeline architecture in DESIGN §1.
- The research or scraping pipeline is a separate system with different failure modes (rate limits, legality, quality). **→ adopted:** moved to Not now as a separate tool that only writes drafts.

## 3. Frontend / visualization engineer

- Canvas or WebGL is overkill at this scale. SVG is accessible and testable. **→ adopted:** DESIGN §4.
- A shared visual language matters more than per-scene polish, or the atlas will feel like 20 different apps. **→ adopted:** NFR-4 and the DESIGN §3 primitives.
- Reduced motion and keyboard access are cheap now and expensive later. **→ adopted:** NFR-3 and AC-7.

## 4. AI practitioner / agent engineer

- "Swarms are faster" is often false. Coordination overhead, merge conflicts and token cost are the real story. **→ adopted:** the cost and rework metrics in FR-2.6 and the failure case in FR-3.3.
- Simulations can make things look precise when they are not. **→ adopted:** the toy-model label and assumptions in FR-4.2.
- The field moves monthly, so stale advice is harmful. **→ adopted:** NFR-6, `lastReviewed` and dated sources.

## 5. Product / scope

- "All of AI" is too broad for a first release, so prove the content shape with 3 concepts first. **→ adopted:** AC-1 and the milestones in CLAUDE.md.
- The graph only becomes valuable once there are about 8 concepts, so build it after the lessons. **→ adopted:** the graph is M5.
- Who is the primary user? **→ decided by owner (2026-12-15):** the practising engineer is primary and the curious builder secondary (REQUIREMENTS §2).

## Open questions for the owner

1. ~~Primary user~~: decided, practising engineer.
2. ~~Project name~~: decided, "AI Atlas".
3. ~~Stack~~: decided, Vite + React + TypeScript with SVG behind a swappable `Renderer`.
