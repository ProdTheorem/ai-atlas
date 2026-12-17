# Atlas map: what a software engineer needs to know about AI

Status: the areas and signals below guide what to build; progress lives in issues. Sources: 7 repo reads (React docs, cursor/plugins, hiring-without-whiteboards, Karpathy, Simon Willison, llama.cpp/Raschka/Huyen, Anthropic/Hamel/Eugene Yan articles), `mksglu/context-mode`, and GitHub trending (monthly, read 2026-12-16; the page was read via a model summary and listed 17 repos, so treat it as a sample). All repo claims are the authors' own and not verified.

## 1. Learning areas (the shape of the Atlas)

Each area is a cluster of concepts in the graph. Existing `category` values are in **bold**; the others would need a schema change.

| #   | Area                  | What an engineer needs                                                     | Status                                  |
| --- | --------------------- | -------------------------------------------------------------------------- | --------------------------------------- |
| 1   | **Foundations** (new) | Tokens, context window, sampling, cost and latency, why models fail        | see `content/concepts/`                 |
| 2   | **specification**     | Prompts, structured output, acceptance criteria written before work        | partly: `acceptance-criteria`           |
| 3   | **context**           | Context budget, offloading, retrieval, memory files, compaction            | see `content/concepts/`                 |
| 4   | **tooling**           | Tool use, MCP, skills, plugins, agent-friendly CLIs, permissions           | see `content/concepts/`                 |
| 5   | **orchestration**     | Single vs multi-agent, serial vs parallel, routing, loops, stop conditions | `swarm-vs-single`, `serial-vs-parallel` |
| 6   | **evaluation**        | Eval sets, LLM judges, gates, regression, human labels                     | partly: `acceptance-criteria`           |
| 7   | **safety**            | Prompt injection, sandboxing, least privilege, red-teaming                 | see `content/concepts/`                 |
| 8   | **Models** (new)      | Fine-tuning, quantisation, steering, training small models from scratch    | see `content/concepts/`                 |
| 9   | **Operations** (new)  | Cost control, caching, observability, deployment                           | see `content/concepts/`                 |
| 10  | **Workflow** (new)    | Agentic development methodology: plan, review loops, skills in a team      | see `content/concepts/`                 |

Entry levels: `intro` (what and why), `core` (trade-offs and failure modes), `advanced` (internals and measurement). Rule from react.dev's docs: no forward references or cycles between lessons (a test over `links[]` can enforce it).

## 2. Lesson backlog

Tracked as GitHub issues labelled `type:lesson` (one per unbuilt lesson, with `area:<area>`). Built lessons live in `content/concepts/`. Add a lesson idea with the Idea issue form.

## 3. What trending tells us (monthly sample, 17 repos)

About 14 of 17 were AI-related, and most were not models. They were the layer around models:

- **Skills and plugins** (anthropics/skills, cursor/plugins, stitch-skills, obra/superpowers, last30days, ffmpeg-skill)
- **Agent control and fleets** (orca, t3code, LoopForge)
- **Agent-native interfaces** (CLI-Anything)
- **Security** (ARTEX, Claude-BugHunter)
- **Model tinkering** (minimind: train a 64M model in two hours; heretic: modify model behaviour without training)

So the engineering skill in demand is harness design: tools, skills, permissions and orchestration. That matches areas 4, 5 and 7 above, which are the thinnest in our content today.

## 4. Showcase and credibility additions (from the repo reads)

- README: demo first, two-command quickstart, link bar, badges.
- `CONTRIBUTING.md` and `CRITERIA.md` (written inclusion rules, a way to remove a bad concept).
- "~N lines" per scene (Karpathy), "You will learn" bullets (react.dev), highlight what changed between lanes, static before/after fallback with alt text.
- Dated changelog and TIL-style notes (Simon Willison), preview build per PR, `/llms.txt`.
- Quick vs full path table on the home page (Raschka).
- Start button instead of autoplay (owner request).
