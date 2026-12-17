# Decisions

One dated line per decision (owner unless noted). Newest last.

- 2026-12-15: The project is named "AI Atlas".
- 2026-12-15: Primary user is the practising engineer; the curious builder is secondary.
- 2026-12-15: Stack is Vite + React + TypeScript, static site, content as files in git, SVG scenes, simulation separate from rendering.
- 2026-12-15: Visuals are swappable behind a `Renderer` interface; build with placeholder shapes first.
- 2026-12-15: Content must not be coupled to the app: a new concept needs no edits outside its folder (critic review).
- 2026-12-15: Simulation is pure data (Timelines) so tests, step-back and determinism are cheap (critic review).
- 2026-12-15: SVG, not canvas or WebGL; reduced motion and keyboard access from the start (critic review).
- 2026-12-15: At most 3 knobs per scene; every concept needs a triggerable failure case and listed toy-model assumptions (critic review).
- 2026-12-15: The research or scraping pipeline is a separate later tool that only writes drafts (critic review).
- 2026-12-15: Prove the content shape with 3 concepts first; build the graph after the lessons (critic review).
- 2026-12-15: Content goes stale fast, so every concept has dated sources and `lastReviewed`; flagged "review due" after 6 months (design).
- 2026-12-16: M5 style is a restrained dark-purple "pro" look (flat cards, no glow), replacing the "cute" idea.
- 2026-12-16: A Start button, not autoplay.
- 2026-12-17: Merge PRs once CI is green, except for anything sensitive (secrets, settings, visibility, deploys, deleting data); show one preview screenshot after each merge.
- 2026-12-17: Stop work at 50% weekly usage.
- 2026-12-17: Deploy (GitHub Pages) comes last; the repo is private, so it is owner-only.
- 2026-12-17: Model filters use an optional `models.tiers` hint on concepts plus a "Choosing a model" guide (PR #20).
- 2026-12-17: Learning flow v2: predict, worked example, check question, fewer visible controls (PR #21).
- 2026-12-17: Work is tracked in GitHub issues (Idea form, then triage to `ready`); `docs/IDEAS.md` and the CLAUDE.md milestone list are retired.
- 2026-12-17: Reader progress is browser-only (`localStorage` key `atlas.progress`): a lesson is done when its Check step is finished; quiet badges and milestones, no streaks or points (#120).
- 2026-12-17: Sidebar grouped by intent: Explore (Map, Areas, People & repos, Choosing a model), Learn (Tracks), You (Your progress). Tracks are the one guided system; `/paths` and `/goal/<id>` redirect into them (#123).
