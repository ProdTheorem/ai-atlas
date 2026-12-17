> Historical, as of M0–M7. Kept for reference; not maintained. Current docs: ../ARCHITECTURE.md, ../DECISIONS.md.

# AI Atlas: design and architecture

Status: draft v1 (M0). These are proposed choices; confirmed ones move to `CLAUDE.md` → Decisions.

## 1. Architecture: three layers

```
┌───────────────────────────────────────────────────────────┐
│  CONTENT  content/concepts/<id>/                          │
│    concept.yaml  lesson.md  scene.ts                      │
│  content/paths/*.yaml (learning paths)                    │
└──────────────┬────────────────────────────────────────────┘
               │ auto-discovered at build (import.meta.glob)
┌──────────────▼────────────────────────────────────────────┐
│  CORE  src/core/                                          │
│    schema (zod) · registry · graph builder · sim runner   │
│    sim = pure function: (seed, knobs) → Timeline of events│
└──────────────┬────────────────────────────────────────────┘
               │ Timeline (plain data)
┌──────────────▼────────────────────────────────────────────┐
│  VIEW  src/ui/                                            │
│    Renderer interface → placeholder | cute (swappable)    │
│    player controls · playground                           │
│    comparison lanes · concept page · graph view           │
└───────────────────────────────────────────────────────────┘
        (later, separate repo/tool) RESEARCH → draft concepts
```

**Key rule: simulation and rendering are separate.** A scene's `simulate(seed, knobs)` returns a **Timeline**: a list of events with timestamps. The renderer only plays timelines. This gives us:

- determinism tests without a browser
- metrics computed from the same events that are drawn
- step back/forward for free, because state at tick N is a fold of the events
- new primitives without touching existing concepts

**Second rule: visuals are a plug-in.** The UI calls a `Renderer` (`draw(state, viewport)`), so the look can be redone without touching lessons. A **placeholder renderer** of plain shapes ships first. The **playground** (`/playground`) lets you try any scene, seed and knob, with the raw event log beside it, before any visual polish. The cute renderer is a later milestone (M5).

## 2. Data shapes (sketch)

```ts
// concept.yaml (validated by zod)
id: swarm-vs-single
title: Swarm vs single agent
takeaway: Many agents finish faster only when the work splits cleanly.
category: orchestration        # orchestration | specification | context | tooling | evaluation | safety
level: core                    # intro | core | advanced
links:
  - { to: serial-vs-parallel, rel: builds-on }
  - { to: acceptance-criteria, rel: pairs-with }
sources:
  - { url: "...", author: "...", date: 2026-05-01, note: "..." }
lastReviewed: 2026-12-15

// scene.ts
export default defineScene({
  knobs: { agents: { min: 1, max: 8, default: 4 }, coupling: { min: 0, max: 1, default: 0.2 } },
  lanes: { with: (seed, k) => simulateSwarm(seed, k), without: (seed, k) => simulateSingle(seed, k) },
  assumptions: ["Each subtask costs 1–3 ticks", "Coupled subtasks must wait for their dependency"],
});

// Timeline event
type Event = { t: number; kind: "spawn" | "assign" | "work" | "wait" | "message" | "gate-pass" | "gate-fail" | "merge" | "done";
               actor?: string; target?: string; caption?: string; metrics?: Partial<Metrics> };
```

## 3. Visual design

- **Visual language (shared by all scenes):**
  - **Agent**: a rounded blob with two dot eyes. Its colour shows its role, and its expression shows its state (working, waiting, confused, done).
  - **Task**: a soft rectangle card that splits into subtask chips.
  - **Gate**: a little archway that turns green or red (acceptance criteria, tests, review).
  - **Context**: a backpack or jar that fills up, and overflows once the context window is full.
  - **Message**: a paper plane between agents. Merge conflicts show as two chips bumping.
- **Palette:** pastel on off-white, with one accent per category. It also works in dark mode.
- **Motion:** easing with a slight overshoot, never more than about 400 ms per move. Reduced-motion users get the same scene in step mode.
- **Concept page layout:**

```
┌ Title ─────────────────────── takeaway (1 line) ┐
│ [ WITH ▸ lane ]        │ [ WITHOUT ▸ lane ]     │
│   scene                │   scene                │
├─ ◀ ▶ ⟲  speed ──  knobs: agents [4] coupling ── ┤
│ caption: "Agent 3 waits on Agent 1…"            │
├─ results: ticks 12 vs 30 · rework 3 vs 0 ───────┤
│ What happened · When to use / not · Toy-model   │
│ assumptions · Sources · Related (mini-graph)    │
└─────────────────────────────────────────────────┘
```

- **Graph view:** a force-directed layout (d3-force) on a calm dark canvas, coloured by category. Hovering a node dims everything except its neighbours, and learning paths draw as a glowing route.

## 4. Tech stack (decided 2026-12-15)

| Need            | Choice                                               | Why                                                                                        |
| --------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| App             | Vite + React + TypeScript                            | Fast and typed, with simple static output                                                  |
| Scene rendering | SVG + small custom tween layer (or Motion)           | Crisp, accessible, inspectable, easy to test; canvas is unnecessary at 50 or fewer objects |
| Graph           | d3-force rendered to SVG                             | Standard and controllable                                                                  |
| Schema          | zod                                                  | Readable validation errors (AC-6)                                                          |
| Content         | YAML + Markdown + TS, loaded with `import.meta.glob` | No registry edits (AC-3)                                                                   |
| Tests           | Vitest (+ Testing Library for smoke renders)         | Same toolchain                                                                             |
| Deploy          | GitHub Pages via Actions                             | Free and static                                                                            |

## 5. Repo layout

```
ai-atlas/
  CLAUDE.md            build spec (milestones, rules, decisions)
  docs/                REQUIREMENTS · DESIGN · CRITIC_REVIEW · learning-checks
  content/concepts/<id>/{concept.yaml, lesson.md, scene.ts}
  content/paths/*.yaml
  src/core/            schema, registry, graph, sim helpers (pure, no React)
  src/ui/primitives/   Agent, Task, Gate, Context, Message …
  src/ui/              Player, ComparisonLanes, ConceptPage, GraphView
  scripts/new-concept.ts
  tests/
```

## 6. Initial concept backlog (categories show the "whole of AI" scope)

| Category      | Concepts (★ = v1)                                                                 |
| ------------- | --------------------------------------------------------------------------------- |
| Orchestration | ★ swarm-vs-single, ★ serial-vs-parallel, orchestrator-worker, handoffs, subagents |
| Specification | ★ acceptance-criteria, plan-before-code, small-milestones                         |
| Context       | context-window, memory, retrieval (RAG), context-rot                              |
| Tooling       | tools/function-calling, skills, MCP, hooks                                        |
| Evaluation    | evals, tests-as-feedback, quality-gates, critic/reviewer agents, LLM-as-judge     |
| Safety & cost | human-in-the-loop, permissions, token cost, prompt injection                      |

## 7. Risks

| Risk                                | Mitigation                                                                                      |
| ----------------------------------- | ----------------------------------------------------------------------------------------------- |
| Toy models teach the wrong lesson   | Assumption list on every scene, a failure case is required, practitioner review of each concept |
| The engine grows into a game engine | Primitives are capped. A new primitive needs at least 2 concepts that use it                    |
| Content goes stale as AI moves fast | `lastReviewed` plus a "review due" flag, dated sources                                          |
| Pretty but no learning              | AC-8 learning check with real people                                                            |
