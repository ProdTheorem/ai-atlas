// M3 lesson: the same task, done by one agent and by a swarm. Coupling decides whether the swarm pays off.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const SUBTASKS = 6
const sizesOf = (rng: Rng) => Array.from({ length: SUBTASKS }, () => rng.int(2, 4))

function single(rng: Rng): SimEvent[] {
  const a = 'agent-1'
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: a, caption: `${a} starts with the whole task in one context` },
  ]
  let t = 0
  sizesOf(rng).forEach((size, i) => {
    const task = `subtask-${i + 1}`
    events.push(
      {
        t,
        kind: 'assign',
        actor: a,
        target: task,
        caption: `${a} picks up ${task} (${size} ticks)`,
      },
      {
        t,
        kind: 'work',
        actor: a,
        target: task,
        caption: `${a} works on ${task}`,
        metrics: { cost: size },
      },
    )
    t += size
    events.push({ t, kind: 'done', actor: a, target: task, caption: `${a} finishes ${task}` })
  })
  events.push({ t, kind: 'done', actor: a, caption: 'Single agent is done: no handoffs, no merge' })
  return events
}

function swarm(rng: Rng, k: { agents: number; coupling: number }): SimEvent[] {
  const sizes = sizesOf(rng) // same draws as the single lane, so both lanes get the same task
  const c = k.coupling / 10
  const names = Array.from({ length: k.agents }, (_, i) => `agent-${i + 1}`)
  const events: SimEvent[] = names.map((a) => ({
    t: 0,
    kind: 'spawn',
    actor: a,
    caption: `${a} joins and loads its own copy of the context`,
    metrics: { cost: 1 },
  }))
  const freeAt = names.map(() => 0)
  const finish: number[] = []
  const owner: string[] = []
  let dependents = 0
  sizes.forEach((size, i) => {
    const task = `subtask-${i + 1}`
    const dependent = i > 0 && rng.next() < c // needs the previous subtask's output
    const ready = dependent ? finish[i - 1] : 0
    const w = freeAt
      .map((f) => Math.max(f, ready))
      .reduce((best, s, j, all) => (s < all[best] ? j : best), 0)
    const a = names[w]
    const start = Math.max(freeAt[w], ready)
    if (start > freeAt[w]) {
      events.push({
        t: freeAt[w],
        kind: 'wait',
        actor: a,
        target: task,
        caption: `${a} waits: ${task} needs the previous result`,
      })
    }
    let workStart = start
    let extra = 0
    if (dependent) {
      dependents++
      extra = 1
      workStart = start + 1
      events.push({
        t: start,
        kind: 'message',
        actor: owner[i - 1],
        target: a,
        caption: `${owner[i - 1]} re-sends context to ${a} (1 tick, 1 cost)`,
        metrics: { cost: 1 },
      })
    }
    const end = workStart + size + extra
    freeAt[w] = end
    finish[i] = end
    owner[i] = a
    events.push(
      {
        t: workStart,
        kind: 'assign',
        actor: a,
        target: task,
        caption: `${a} picks up ${task} (${size} ticks)`,
      },
      {
        t: workStart,
        kind: 'work',
        actor: a,
        target: task,
        caption: extra
          ? `${a} works on ${task} and fixes clashes with the earlier work (+1 tick rework)`
          : `${a} works on ${task}`,
        metrics: { cost: size + extra, rework: extra },
      },
      { t: end, kind: 'done', actor: a, target: task, caption: `${a} finishes ${task}` },
    )
  })
  const mergeTicks = 1 + Math.ceil(dependents / 2)
  const all = Math.max(...freeAt)
  events.push(
    {
      t: all,
      kind: 'merge',
      actor: names[0],
      target: 'result',
      caption: `${names[0]} merges everyone's work (${mergeTicks} ticks)`,
      metrics: { cost: mergeTicks },
    },
    {
      t: all + mergeTicks,
      kind: 'done',
      actor: names[0],
      caption: dependents > 1 ? `Swarm is done, after ${dependents} handoffs` : 'Swarm is done',
    },
  )
  return events
}

export default defineScene({
  roles: { without: 'single', with: 'swarm' },
  claims: [
    {
      says: 'the single lane does the same work for any knobs',
      knobs: { agents: 2, coupling: 0 },
      measure: 'ticks',
      lane: 'without',
      is: 'equal',
      than: { lane: 'without', knobs: { agents: 5, coupling: 10 } },
      eachSeed: true,
    },
    {
      says: 'a swarm is faster on independent work',
      knobs: { agents: 3, coupling: 0 },
      measure: 'ticks',
      lane: 'with',
      is: 'less',
      than: 'without',
      eachSeed: true,
    },
    {
      says: 'at max coupling a swarm is slower',
      knobs: { agents: 3, coupling: 10 },
      measure: 'ticks',
      lane: 'with',
      is: 'more',
      than: 'without',
      eachSeed: true,
    },
    {
      says: 'at max coupling a swarm costs more',
      knobs: { agents: 3, coupling: 10 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
      eachSeed: true,
    },
  ],
  presentation: {
    laneLabels: { single: 'Single agent (without)', swarm: 'Swarm (with)' },
    failures: [{ label: 'Show the failure case', knob: 'coupling', value: 10 }],
    verdict: ({ single: a, swarm: b }) =>
      b.metrics.ticks < a.metrics.ticks && b.metrics.cost <= a.metrics.cost
        ? 'The swarm is faster and not costlier here.'
        : b.metrics.ticks < a.metrics.ticks
          ? 'The swarm is faster but costs more: you pay for speed.'
          : 'The swarm does not pay off here: it is no faster and costs more. Coupling eats the gain.',
  },
  knobs: {
    agents: { label: 'Agents in the swarm', min: 2, max: 5, default: 3 },
    coupling: {
      label: 'Coupling (0 = independent subtasks, 10 = each needs the last)',
      min: 0,
      max: 10,
      default: 2,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: the task has ${SUBTASKS} subtasks of 2–4 ticks, costing 1 unit per tick`,
    "Coupling is the chance a subtask needs the previous subtask's output; it then waits for it",
    'Each handoff costs 1 tick and 1 cost unit to re-send context, plus 1 tick and 1 unit of rework to fix clashes',
    'Each extra agent costs 1 unit to load context; merging costs 1 tick plus 1 per two dependent subtasks',
    'Agents never fail and every subtask takes exactly its stated time',
  ],
  lanes: { single, swarm },
})
