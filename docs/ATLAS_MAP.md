# Atlas map: what a software engineer needs to know about AI

Status: proposal for discussion, not built. Sources: 7 repo reads (React docs, cursor/plugins, hiring-without-whiteboards, Karpathy, Simon Willison, llama.cpp/Raschka/Huyen, Anthropic/Hamel/Eugene Yan articles), `mksglu/context-mode`, and GitHub trending (monthly, read 2026-12-16; the page was read via a model summary and listed 17 repos, so treat it as a sample). All repo claims are the authors' own and not verified.

## 1. Learning areas (the shape of the Atlas)

Each area is a cluster of concepts in the graph. Existing `category` values are in **bold**; the others would need a schema change.

| # | Area | What an engineer needs | Status |
|---|---|---|---|
| 1 | **Foundations** (new) | Tokens, context window, sampling, cost and latency, why models fail | none yet |
| 2 | **specification** | Prompts, structured output, acceptance criteria written before work | partly: `acceptance-criteria` |
| 3 | **context** | Context budget, offloading, retrieval, memory files, compaction | none yet |
| 4 | **tooling** | Tool use, MCP, skills, plugins, agent-friendly CLIs, permissions | none yet |
| 5 | **orchestration** | Single vs multi-agent, serial vs parallel, routing, loops, stop conditions | `swarm-vs-single`, `serial-vs-parallel` |
| 6 | **evaluation** | Eval sets, LLM judges, gates, regression, human labels | partly: `acceptance-criteria` |
| 7 | **safety** | Prompt injection, sandboxing, least privilege, red-teaming | none yet |
| 8 | **Models** (new) | Fine-tuning, quantisation, steering, training small models from scratch | none yet |
| 9 | **Operations** (new) | Cost control, caching, observability, deployment | none yet |
| 10 | **Workflow** (new) | Agentic development methodology: plan, review loops, skills in a team | none yet |

Entry levels: `intro` (what and why), `core` (trade-offs and failure modes), `advanced` (internals and measurement). Rule from react.dev's docs: no forward references or cycles between lessons (a test over `links[]` can enforce it).

## 2. Lesson backlog

Each needs: one with-vs-without scene, a knob, a failure case, dated sources (DoD, REQUIREMENTS §7).

| Id | Area | With vs without | Failure case |
|---|---|---|---|
| `context-offloading` | context | Big tool output kept in the context vs stored outside and queried | Retrieval misses the one line that mattered; extra calls. Source: `mksglu/context-mode` (author claims only, never present its numbers as ours) |
| `eval-gate-vs-vibes` | evaluation | Regression eval set vs spot checks | Fixing one case breaks others |
| `llm-judge-calibration` | evaluation | LLM judge vs human labels | Agreement looks high, recall is poor (imbalanced classes) |
| `rag-hybrid-retrieval` | context | Keyword vs embeddings vs hybrid | Embeddings miss IDs and acronyms |
| `evaluator-optimizer-loop` | orchestration | Generate-and-critique loop vs one shot | No stop condition, cost balloons |
| `agent-stop-conditions` | orchestration | Iteration caps and checkpoints vs none | Errors compound over many steps |
| `prompt-chain-vs-single-call` | specification | Checked chain vs one call | Latency and cost for no gain |
| `router-vs-one-big-model` ⭐ owner pick | orchestration | Route each task to the cheapest model that does it well (e.g. pattern-following lessons to a small model, new design work to a strong one) vs one big model for everything. Knobs: task difficulty mix, routing threshold. Metrics: cost, quality, latency | A hard case is misjudged as easy and sent to the weak path; or routing overhead outweighs the savings on uniform work |
| `semantic-cache` | operations | Cache vs none | Similar query gets a wrong cached answer |
| `agent-skills-vs-prompt-dump` | tooling | Load a skill on demand vs everything in the prompt | Skill not triggered, or too many skills crowd the context |
| `agent-native-cli` | tooling | Agent drives a CLI with a machine-readable contract vs clicking a UI | Unclear contract, so the agent guesses flags |
| `fleet-orchestration-limits` | orchestration | Many parallel agent sessions vs one | Review bottleneck: humans cannot check output as fast as it appears |
| `autonomous-security-testing-scope` | safety | Agent with a scope guard vs without | Out-of-scope action (never target anything you do not own) |
| `train-small-model` | models | Fine-tune or train small vs prompt a large model | Small model overfits, benchmarks mislead |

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
