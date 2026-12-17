# AI Atlas: build spec

A visual, cute and teachable field guide to working with AI, made mainly for practising engineers (trade-offs, failure modes and metrics first, with plain takeaways for beginners). Each technique is a concept folder that renders as an animated comparison scene, and all concepts connect in an Obsidian-style graph.
Full detail: `docs/REQUIREMENTS.md` (requirements + AC), `docs/DESIGN.md` (architecture), `docs/CRITIC_REVIEW.md`.

## Working rules
- One milestone per session. Read this file and only the files you change.
- Branch `m<N>-<slug>`, then a PR into `main`. Report checkboxes as pass/fail and stop to ask when something is unclear.
- Simulation (`src/core`) stays pure and free of React. The UI only plays Timelines, through a swappable `Renderer`.
- Visuals stay thin until M5: try ideas in `/playground` with placeholder shapes before polishing anything.
- A new concept must not need edits outside `content/concepts/<id>/`.
- Keep a small core test suite: schema, determinism, smoke render.
- Critics: an inline panel of at most 3 bullets per lens. Use subagents only if asked.

- Ideas live in `docs/IDEAS.md`. One session, one branch and one PR per idea; merge when CI is green. Stop at 50% weekly usage.

## Milestones
**M0 Spec** (this)
- [x] Requirements, acceptance criteria, design and critic review written
- [x] Owner answers the open questions in `docs/CRITIC_REVIEW.md`

**M1 Skeleton + content model**
- [x] Vite + React + TS app builds, and `npm test` runs in CI
- [x] zod schema for `concept.yaml`, and an invalid file fails with the field name (AC-6)
- [x] Registry auto-discovers concept folders, and a placeholder concept renders at `/c/<id>`
- [x] `npm run new-concept <id>` scaffolds a valid folder (AC-3 test)

**M2 Scene engine + playground**
- [x] Timeline type plus `defineScene`, with pure `simulate(seed, knobs)`
- [x] `Renderer` interface: the UI draws Timelines only through it, never through lesson code
- [x] Placeholder renderer (plain circles, boxes, labels; no styling work)
- [x] `/playground` page: pick any scene, set seed and knobs, play/pause/step/speed, live caption, raw event log
- [x] Determinism test passes (AC-5), and reduced motion defaults to step mode

**M3 Lesson: Swarm vs single agent** (placeholder visuals)
- [x] Comparison lanes plus results strip, with knobs for agents and coupling
- [x] Failure case visible (high coupling makes the swarm slower or costlier)
- [x] Meets the concept DoD (REQUIREMENTS §7)

**M4 Lessons: Serial vs parallel, Acceptance criteria as a gate** (placeholder visuals)
- [x] Both meet the DoD, and the Gate primitive is reused
- [ ] Learning check run with at least 2 people (AC-8)

**M5 Visual style pass**
- [x] "Pro" dark-purple renderer (agent tiles, checkpoint gate, status cards) behind the same `Renderer` interface (replaces the "cute" idea, owner decision)
- [x] Switching renderer needs zero edits in `content/` (AC-9 test), and the playground can toggle renderers

**M6 Concept graph + home**
- [x] Force graph from `links[]`, with hover highlighting, click to open and filters (AC-4)
- [x] One learning path highlighted, plus a list-view fallback

**M7 Polish + deploy**
- [ ] Keyboard and accessibility pass (AC-7), plus the "review due" flag
- [ ] GitHub Pages deploy

## Not now
Research or scraping pipeline (a separate tool later, drafts only) · live LLM calls in scenes · accounts and progress · mobile-first · i18n · CMS

## Decisions
- 2026-12-15: Visuals are swappable behind a `Renderer` interface. Build the playground with placeholder shapes first and do the cute style pass after the lessons work (owner).
- 2026-12-15: The project name is "AI Atlas" (owner).
- 2026-12-15: The primary user is the practising engineer, with the curious builder secondary (owner).
- 2026-12-15: Stack is Vite + React + TypeScript, a static site with content as files in git, SVG scenes and simulation separate from rendering (owner).
- 2026-12-16: M5 style is a restrained dark-purple "pro" look (flat cards, no glow), not cute (owner).
