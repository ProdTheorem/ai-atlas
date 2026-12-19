# AI Atlas

A visual field guide to working with AI for practising engineers: trade-offs, failure modes and metrics first, plain takeaways for beginners. Each technique is a concept folder that plays as an animated with-vs-without scene, linked in a galaxy and graph. Private repo `ProdTheorem/ai-atlas`.

## Working rules

- Simulation (`src/core`) stays pure and free of React. The UI plays Timelines only through a swappable `Renderer`.
- A new concept must not need edits outside `content/concepts/<id>/`.
- Keep the core tests small: schema, determinism, smoke render. `npm test` and `npm run build` must pass.
- Cite only sources you are sure exist, with author and date; say if a URL was not checked.
- No subagents unless the owner asks. Keep tokens low.

## Where things live

| What                                      | Where                                                                                                                                                                                                                                                                                          |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Work to do                                | GitHub issues on the board https://github.com/users/ProdTheorem/projects/1 (columns Inbox → Ready → In progress → Done; add new issues to it with `gh project item-add 1 --owner ProdTheorem --url <issue>`) (labels: `inbox`, `ready`, `owner-only`, `type:*`, `area:*`, `size:*`, `model:*`) |
| Architecture                              | `docs/ARCHITECTURE.md`                                                                                                                                                                                                                                                                         |
| Decisions (dated)                         | `docs/DECISIONS.md`                                                                                                                                                                                                                                                                            |
| Learning areas, trend signals             | `docs/ATLAS_MAP.md`                                                                                                                                                                                                                                                                            |
| Research summaries                        | `docs/research/`                                                                                                                                                                                                                                                                               |
| What belongs in the Atlas                 | `CRITERIA.md`, `CONTRIBUTING.md`                                                                                                                                                                                                                                                               |
| Owner's vocabulary log (append new terms) | `docs/VOCABULARY.md`                                                                                                                                                                                                                                                                           |
| Old specs, milestones                     | `docs/archive/` (historical, as of M0–M7)                                                                                                                                                                                                                                                      |

## Work loop

1. The owner gives ideas in chat or with the Idea issue form (label `inbox`).
2. The main session triages them into issues: labels, 2–4 acceptance-criteria checkboxes, size and model. Clear ones become `ready`. Before an idea of size M or bigger becomes `ready`, run the `sceptic` agent (`.claude/agents/sceptic.md`) on it and note its verdict in the issue.
3. Only `ready` issues get built: one session per issue, one branch, one PR with `Closes #N`, merged when CI is green. Status comes from merged PRs, not hand-edited lists.
4. A session reads this file, its issue, and only the files it changes. Report acceptance criteria as pass/fail and stop to ask when something is unclear.

## Skills

- Building a lesson (concept folder): follow `.claude/skills/add-lesson/SKILL.md`.

## Owner rules

- Stop at 50% weekly usage.
- Look: flat, professional, no glow. Three themes (Refined dark purple = default, Paper atlas, Dusk ink) live as tokens in `src/ui/themes.css`; use `var(--…)`, never a hard-coded colour.
- Never anything sensitive (secrets, settings, visibility, deploys, deleting data) without asking.
- `owner-only` issues are for the owner to do.
