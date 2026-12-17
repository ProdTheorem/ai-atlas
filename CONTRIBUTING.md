# Contributing a concept

1. `npm run new-concept <id>` (kebab-case id). It creates `content/concepts/<id>/` with a valid `concept.yaml`, `lesson.md` and `scene.ts`.
2. Fill in the scene: two lanes (without, with), at most 3 knobs, a captioned event for every step, and a failure case a reader can trigger with one button. Use the seeded `rng`, never `Math.random`.
3. List the toy-model assumptions in `scene.assumptions`.
4. Link to at least one other concept in `links[]`, and cite sources with author and date. Only cite what you are sure exists, and say if a URL was not checked.
5. `npm test` must pass: schema, determinism, smoke render, and the Definition of Done checks.
6. Open a PR. A concept is published only when it meets the [criteria](CRITERIA.md) and the Definition of Done (the checklist in the Lesson issue form, `.github/ISSUE_TEMPLATE/lesson.yml`).

Do not edit files outside your concept folder to add a concept. If you need that, open an issue first. Work is tracked in GitHub issues: build only issues labelled `ready`, one PR per issue with `Closes #N`.

## Commit messages

Start each commit with a prefix: `feat:` (new behaviour or concept), `fix:` (bug fix), `docs:` (docs only), `chore:` (tooling, config, deps), `test:` (tests only), `refactor:` (no behaviour change). Example: `feat: add retrieval concept`.
