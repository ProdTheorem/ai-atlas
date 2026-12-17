> Historical, as of M0–M7. Status is now tracked in GitHub issues.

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
