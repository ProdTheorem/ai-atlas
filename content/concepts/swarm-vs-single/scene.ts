// Tiny demo scene so the M2 playground has something to play. The real lesson logic is M3.
import { defineScene, type SimEvent } from "../../../src/core/scene.ts";

const SUBTASKS = 4;

/** Greedy plan: each subtask goes to whichever agent frees up first. */
function plan(agents: string[], sizes: number[]): SimEvent[] {
  const events: SimEvent[] = agents.map((a) => ({ t: 0, kind: "spawn", actor: a, caption: `${a} joins` }));
  const freeAt = agents.map(() => 0);
  sizes.forEach((size, i) => {
    const task = `subtask-${i + 1}`;
    const w = freeAt.indexOf(Math.min(...freeAt));
    const a = agents[w];
    const start = freeAt[w];
    freeAt[w] = start + size;
    events.push(
      { t: start, kind: "assign", actor: a, target: task, caption: `${a} picks up ${task} (${size} ticks)` },
      { t: start, kind: "work", actor: a, target: task, caption: `${a} works on ${task}`, metrics: { cost: size } },
      { t: freeAt[w], kind: "done", actor: a, target: task, caption: `${a} finishes ${task}` },
    );
  });
  let end = Math.max(...freeAt);
  if (agents.length > 1) {
    end += 1;
    events.push({ t: end, kind: "merge", actor: agents[0], target: "result", caption: `${agents[0]} merges everyone's work`, metrics: { cost: 1 } });
  }
  events.push({ t: end, kind: "done", actor: agents[0], caption: "All subtasks are done" });
  return events;
}

export default defineScene({
  knobs: { agents: { label: "Agents in the swarm", min: 1, max: 4, default: 2 } },
  assumptions: [
    "Demo only: placeholder for the M3 lesson",
    `The task has ${SUBTASKS} independent subtasks of 1–3 ticks each, costing 1 unit per tick`,
    "Merging the swarm's work costs 1 extra tick and 1 cost unit",
  ],
  lanes: {
    single: (rng) => plan(["agent-1"], Array.from({ length: SUBTASKS }, () => rng.int(1, 3))),
    swarm: (rng, k) =>
      plan(Array.from({ length: k.agents }, (_, i) => `agent-${i + 1}`), Array.from({ length: SUBTASKS }, () => rng.int(1, 3))),
  },
});
