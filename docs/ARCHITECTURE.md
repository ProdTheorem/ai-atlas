# Architecture

Static site: Vite + React + TypeScript + zod. Content is files in git; simulation and drawing are separate. `npm run build` type-checks and builds; `npm test` (Vitest, jsdom) runs in CI.

## Layers

```
content/concepts/<id>/{concept.yaml, lesson.md, scene.ts}   content/paths/*.yaml
   │  auto-discovered with import.meta.glob (src/core/content.ts)
src/core    pure, no React: schema, registry, scene, graph, galaxy, models, review, rng, gate, state
   │  Timelines (plain event data)
src/ui      React: App routes, Comparison, ConceptPage, Constellation, ModelsGuide, Playground, renderers/
```

## Core (`src/core`)

- `schema.ts`: zod `conceptSchema` (strict). Fields: id, title, takeaway, category (the ten areas), level (intro/core/advanced), links[{to, rel}], sources[{url, author, date}], lastReviewed, optional predict, example, check, models. Errors name the file and field.
- `registry.ts` / `content.ts`: build the concept map from YAML + lesson.md; scenes keyed by folder id; learning paths from `content/paths`.
- `scene.ts`: `defineScene` (at most 3 knobs), `simulate(scene, seed, knobs)` returns one Timeline per lane (`with`, `without`). Pure and deterministic via the seeded `rng.ts`. Metrics: ticks, cost, rework, defectsCaught, folded from events.
- `state.ts`: scene state at tick N is a fold of events (step back and forward for free). `gate.ts`: the Gate primitive reused across lessons.
- `graph.ts` (edges from `links[]`, seeded force layout), `galaxy.ts` (areas as clusters, empty ones "unexplored"), `models.ts` (tier guide), `review.ts` ("review due" after 6 months).

## UI (`src/ui`)

Routes: `/` galaxy and graph (`Constellation`), `/c/:id` concept page, `/d/:id` decision card, `/compare` side-by-side compare, `/tracks` and `/tracks/:id` learning tracks, `/models` model guide, `/about`, `/playground`. `Comparison` plays two lanes with Start/pause/step, predict-then-reveal, knobs, failure presets, results table and metric glossary; seed and knobs sync to the URL query. Reduced motion defaults to step mode.

## Renderer

`renderers/renderer.ts`: `Renderer { id, name, draw(state, viewport) }`. Two exist: `placeholder` (plain shapes) and `pro` (dark purple, flat; default). Lessons never import UI, so changing the renderer needs no edits in `content/` (tested).

## Tests (`tests/`)

Schema, scaffold, determinism, renderer swap, smoke render of every concept, plus per-feature tests (galaxy, graph, models, learning flow).

## Adding a concept

`npm run new-concept <id>` scaffolds a folder. A new concept must not need edits outside `content/concepts/<id>/`. Checklist: the Lesson issue form.

## Not now

Research or scraping pipeline, live LLM calls in scenes, accounts and progress, mobile-first, i18n, CMS.
