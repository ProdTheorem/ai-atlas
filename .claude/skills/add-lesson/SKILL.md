---
name: add-lesson
description: Build one new AI Atlas lesson (concept folder) from a `ready` Lesson issue. Use when asked to add, write or build a concept or lesson.
---

# Add a lesson

One lesson = one folder `content/concepts/<id>/`, one issue, one branch, one PR. Edit nothing outside the folder, except the behaviour test (step 5). If you need to, stop and open an issue.

## 1. Read

- `CLAUDE.md`, the issue, `CRITERIA.md`, `CONTRIBUTING.md`. Nothing else until you need it.
- Check the issue is labelled `ready`. Move its card to In progress on the board.

## 2. Scaffold

`npm run new-concept <id>` (kebab-case id). It creates `concept.yaml`, `lesson.md` and `scene.ts` in the concept folder.

## 3. Copy a pattern

Read one finished concept of a similar area, for example `content/concepts/acceptance-criteria/` (all three files). Match its shape; don't invent new scene mechanics.

## 4. Fill in

- `scene.ts`: two lanes (without, with), at most 3 knobs, a caption on every event, one-button failure case, seeded `rng` (never `Math.random`), toy-model assumptions in `scene.assumptions`. Name the lanes with `roles: { without, with }` (key order does not matter).
- `concept.yaml`: valid against the schema, at least 1 source with author and date, at least 1 entry in `links[]` to an existing concept.
- Text budget (tested in `tests/text-limits.test.ts`), plain words for practising engineers, no hype: `hook` is one sentence (≤ 30 words) on why it matters; `watchHint` (≤ 30 words) says what to look for in the lanes; `predict.prompt` is a question and `predict.choices` are plain outcome sentences, one `lane: without` and one `lane: with` (a "tie" choice is added for you), each answering that question; every scene caption ≤ 8 words; the `# The idea` section of `lesson.md` ≤ 60 words.
- `lesson.md`: trade-offs, failure modes and metrics first, then a plain takeaway for beginners.
- Cite only sources you are sure exist; say if a URL was not checked.
- Look: dark purple, flat, no glow.

## 5. Test

Declare `claims` in `scene.ts`, not in `tests/`: at least one where `with` beats `without` on a metric, and one where the failure case flips it, e.g. `{ says: 'caching is cheaper', knobs: { gap: 1 }, measure: 'cost', lane: 'with', is: 'less', than: 'without' }` (summed over seeds 1-10). To count captioned events, add a named function to `measures` next to the caption constant. `tests/concepts.test.tsx` runs every concept's claims, definition of done, lane-order check and page render automatically. A concept may only link to concepts at its own level or lower.

Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. All must pass.

## 6. Definition of Done

- [ ] `concept.yaml` validates, with at least 1 source (author and date), a `hook`, a `watchHint` and outcome `predict.choices`
- [ ] Text budget holds: captions ≤ 8 words, idea ≤ 60 words, hook one sentence
- [ ] Comparison scene with a visible failure or cost case
- [ ] Toy-model assumptions listed; caption covers every step
- [ ] Links to at least 1 other concept
- [ ] Smoke render and determinism tests pass; no edits outside the concept folder

## 7. PR

Branch `lesson/<id>`, commits prefixed `feat:` (see CONTRIBUTING.md). The PR body uses the template and contains `Closes #N`. Report each acceptance criterion as pass/fail. Merge when CI is green.
