> Historical, as of M0–M7. Kept for reference; not maintained. Current docs: ../ARCHITECTURE.md, ../DECISIONS.md.

# AI Atlas: requirements and acceptance criteria

Status: draft v1 (M0). Critic changes are already folded in; see `CRITIC_REVIEW.md`.

## 1. Purpose

AI Atlas is a visual field guide to working with AI. Each technique, such as swarming, acceptance criteria, skills or serial vs parallel agents, is a small animated scene that answers one question:

> **What changes when you use this technique, and when does it hurt?**

The visuals carry the lesson, and the goal is understanding. It is a platform, not a single demo: adding a technique means adding one content folder without touching the app.

## 2. Users

| Persona                                                                             | Needs                                                                                                                    |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Practising engineer** (primary): already builds with agents and Claude Code       | Honest trade-offs, failure modes, cost and coordination metrics, knobs to test their own intuition, sources to go deeper |
| **Curious builder** (secondary): uses ChatGPT or Claude and has heard the buzzwords | A plain-language takeaway and a scene that reads without jargon                                                          |
| **Contributor** (the owner, later others)                                           | A fast, safe way to add or update a concept                                                                              |

Out of scope as users: ML researchers who want model internals.

## 3. Core concepts (glossary)

- **Concept**: one technique or idea, stored as a folder under `content/concepts/<id>/`.
- **Scene**: the animated visual for a concept, built from shared primitives.
- **Comparison**: the same task run two ways, with vs without the technique, side by side.
- **Knob**: a variable the learner can change, such as agent count or task size.
- **Takeaway**: a single sentence that sums up the concept.
- **Graph**: the Obsidian-style map of all concepts and their links.

## 4. Functional requirements

### FR-1 Concept content model

- FR-1.1 Each concept is a folder with `concept.yaml` (metadata), `lesson.md` (text) and `scene.ts` (scene definition).
- FR-1.2 Required metadata: `id`, `title`, `takeaway`, `category`, `level` (intro, core or advanced), `links[]` (related concept ids with a relation type), `sources[]` (url, author, date), `lastReviewed`.
- FR-1.3 A schema validator runs in tests and at build time. An invalid concept fails the build with a readable error.
- FR-1.4 Adding a concept requires **no edits** outside its own folder. An auto-discovered registry handles this.

### FR-2 Scene engine

- FR-2.1 Shared primitives: `Agent`, `Task`/`Subtask`, `Queue`, `Context` (window/memory), `Gate` (a check such as acceptance criteria), `Message`/`Arrow`, `Merge`, `Clock`.
- FR-2.2 Scenes are **deterministic**: same seed and knobs give the same result, so comparisons are fair and testable.
- FR-2.3 Playback controls: play/pause, step forward/back, restart, speed (0.5×–4×).
- FR-2.4 Live caption: a short plain-language line that explains the current step ("Agent 3 is waiting for Agent 1's output").
- FR-2.5 Each scene exposes 0–3 knobs. Changing one re-runs the scene.
- FR-2.6 Scenes show **metrics** where meaningful: elapsed ticks, rework, cost (token units), defects caught.

### FR-3 Comparison mode (main teaching pattern)

- FR-3.1 A concept can show two lanes, **with** vs **without** the technique, on the same task and seed, and both lanes play in sync.
- FR-3.2 A results strip after playback summarises the difference using the same metrics as FR-2.6.
- FR-3.3 Every concept shows at least one **failure or cost case** where the technique does not pay off (for example, a swarm on a serial task means coordination overhead).

### FR-4 Concept page

- FR-4.1 Layout from top to bottom: title and takeaway, scene, "What just happened", "When to use / when not to", sources, related concepts.
- FR-4.2 Every simulation carries a visible **"toy model"** label with its assumptions listed. Scenes illustrate ideas and are not benchmarks.

### FR-5 Concept graph (Obsidian-style)

- FR-5.1 A force-directed graph of every concept, built automatically from `links[]`.
- FR-5.2 Nodes are coloured by category and sized by level. Hovering a node highlights its neighbours, and clicking opens the concept.
- FR-5.3 Filter by category or level.
- FR-5.4 A **learning path** is an ordered list of concept ids, highlighted on the graph as a route.

### FR-6 Navigation

- FR-6.1 A home page with the graph, a "start here" path and a list view as a fallback.
- FR-6.2 Every concept has a stable URL (`/c/<id>`) that can be shared.

### FR-7 Contribution workflow

- FR-7.1 A `CONTRIBUTING.md` template and a scaffold command (`npm run new-concept <id>`) that creates a valid folder.
- FR-7.2 A concept is only "published" when it passes the Definition of Done in section 7.

### FR-8 Playground and swappable visuals

- FR-8.1 A `/playground` page renders any scene with chosen seed and knobs, playback controls, the caption and the raw event log.
- FR-8.2 All drawing goes through a `Renderer` interface. Lessons never import drawing code, so the visual style can change without touching content.
- FR-8.3 A placeholder renderer (plain shapes) exists from the start. The polished renderer comes later.

## 5. Non-functional requirements

| ID    | Requirement                                                                                                                                             |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-1 | Static site: no backend and no accounts. It deploys anywhere, such as GitHub Pages.                                                                     |
| NFR-2 | A concept page is interactive in under 2 s on a mid-range laptop, and scenes run at 60 fps with 50 or fewer animated objects.                           |
| NFR-3 | Accessibility: keyboard-operable controls, `prefers-reduced-motion` respected (step mode by default), captions as text, colour not the only signal.     |
| NFR-4 | Visual style is "cute and calm": soft palette, rounded agents with simple faces, generous whitespace, one consistent visual language across all scenes. |
| NFR-5 | Works at 1024 px wide and above. On mobile, scenes are readable but not optimised.                                                                      |
| NFR-6 | Content accuracy: every claim has a source or is marked as the author's opinion, and concepts older than 6 months are flagged "review due".             |
| NFR-7 | Test suite: schema validation for every concept, determinism tests for the engine, a smoke render for every concept page.                               |

## 6. Acceptance criteria (product level)

The product counts as v1 done when:

- [ ] AC-1 There are at least 3 concepts live: **Swarm vs single agent**, **Serial vs parallel work**, **Acceptance criteria as a gate**.
- [ ] AC-2 Each of those concepts has a comparison scene, at least 1 knob, a failure case, a takeaway and at least 1 dated source.
- [ ] AC-3 Adding a 4th concept with the scaffold command takes no edits outside `content/concepts/<id>/`, and a test proves it.
- [ ] AC-4 The graph shows all concepts and their links, and clicking a node opens its page.
- [ ] AC-5 Running the same seed twice gives identical metrics (determinism test passes).
- [ ] AC-6 A concept with an invalid `concept.yaml` fails `npm test` with a message that names the field.
- [ ] AC-7 Every control can be reached and operated with the keyboard, and reduced motion is respected.
- [ ] AC-9 Swapping the placeholder renderer for the styled one needs no edits in `content/`, and a test proves it.
- [ ] AC-8 **Teaching check:** an engineer who has not seen the project can say in one sentence when swarming hurts, after only watching that scene, with no text. Run this with at least 2 people and record the results in `docs/learning-checks.md`.

## 7. Definition of Done for one concept

- [ ] `concept.yaml` validates and has at least 1 source with author and date
- [ ] A comparison scene exists, or the lesson states why a single scene is enough
- [ ] A failure or cost case is visible in the scene
- [ ] Toy-model assumptions are listed
- [ ] The caption covers every step
- [ ] It links to at least 1 other concept
- [ ] It passes the smoke render and determinism tests

## 8. Not now (explicitly deferred)

- An automated research or scraping pipeline that collects what top engineers say. This will come later as a separate tool that writes draft concepts for human review and never publishes on its own.
- Live LLM calls inside scenes (cost, non-determinism)
- User accounts, progress tracking, quizzes with persistence
- Mobile-first layouts and i18n
- A CMS or editor UI, since content stays as files in git
