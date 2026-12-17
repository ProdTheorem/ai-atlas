// M4 lesson: the same task done serially and in parallel. Dependencies decide whether parallel pays off.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const SUBTASKS = 6
const sizesOf = (rng: Rng) => Array.from({ length: SUBTASKS }, () => rng.int(2, 4))

function serial(rng: Rng): SimEvent[] {
  const a = 'worker-1'
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: a, caption: `${a} will do every step in order` },
  ]
  let t = 0
  sizesOf(rng).forEach((size, i) => {
    const task = `step-${i + 1}`
    events.push(
      { t, kind: 'assign', actor: a, target: task, caption: `${a} starts ${task} (${size} ticks)` },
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
  events.push({
    t,
    kind: 'done',
    actor: a,
    caption: 'Serial run is done: no handoffs, nothing to merge',
  })
  return events
}

function parallel(rng: Rng, k: { workers: number; dependent: number }): SimEvent[] {
  const sizes = sizesOf(rng) // same draws as the serial lane: same task
  // Pick which of steps 2..6 need the previous step's output.
  const order = [1, 2, 3, 4, 5].map((i) => ({ i, r: rng.next() })).sort((x, y) => x.r - y.r)
  const dependent = new Set(order.slice(0, k.dependent).map((o) => o.i))
  const names = Array.from({ length: k.workers }, (_, i) => `worker-${i + 1}`)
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
  sizes.forEach((size, i) => {
    const task = `step-${i + 1}`
    const dep = dependent.has(i)
    const ready = dep ? finish[i - 1] : 0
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
    const workStart = dep ? start + 1 : start
    if (dep) {
      events.push({
        t: start,
        kind: 'message',
        actor: owner[i - 1],
        target: a,
        caption: `${owner[i - 1]} hands its result to ${a} (1 tick, 1 cost)`,
        metrics: { cost: 1 },
      })
    }
    const end = workStart + size
    freeAt[w] = end
    finish[i] = end
    owner[i] = a
    events.push(
      {
        t: workStart,
        kind: 'assign',
        actor: a,
        target: task,
        caption: `${a} starts ${task} (${size} ticks)`,
      },
      {
        t: workStart,
        kind: 'work',
        actor: a,
        target: task,
        caption: `${a} works on ${task}`,
        metrics: { cost: size },
      },
      { t: end, kind: 'done', actor: a, target: task, caption: `${a} finishes ${task}` },
    )
  })
  const all = Math.max(...freeAt)
  const clashes = dependent.size
  events.push(
    gate(
      all,
      'merge-check',
      clashes === 0,
      clashes === 0
        ? 'Merge gate passes: the pieces fit'
        : `Merge gate fails: ${clashes} dependent step(s) clash`,
    ),
  )
  const rework = clashes * 2 // each clash costs 2 ticks and 2 cost to fix
  if (clashes > 0) {
    events.push({
      t: all,
      kind: 'work',
      actor: names[0],
      target: 'result',
      caption: `${names[0]} reworks ${clashes} clash(es) (${rework} ticks)`,
      metrics: { cost: rework, rework: clashes },
    })
  }
  const merge = all + rework
  events.push(
    {
      t: merge,
      kind: 'merge',
      actor: names[0],
      target: 'result',
      caption: `${names[0]} merges the pieces (1 tick, 1 cost)`,
      metrics: { cost: 1 },
    },
    { t: merge + 1, kind: 'done', actor: names[0], caption: 'Parallel run is done' },
  )
  return events
}

export default defineScene({
  roles: { without: 'serial', with: 'parallel' },
  measures: {
    gateFails: (tl) => tl.events.filter((e) => e.kind === 'gate-fail').length,
  },
  claims: [
    {
      says: 'independent steps run faster in parallel',
      knobs: { dependent: 0 },
      measure: 'ticks',
      lane: 'with',
      is: 'less',
      than: 'without',
      eachSeed: true,
    },
    {
      says: 'a chain of dependent steps is slower in parallel',
      knobs: { dependent: 5 },
      measure: 'ticks',
      lane: 'with',
      is: 'more',
      than: 'without',
      eachSeed: true,
    },
    {
      says: 'a chain of dependent steps costs more in parallel',
      knobs: { dependent: 5 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
      eachSeed: true,
    },
    {
      says: 'conflicts fail at the merge gate',
      knobs: { dependent: 5 },
      measure: 'gateFails',
      lane: 'with',
      is: 'more',
      than: 0,
      eachSeed: true,
    },
  ],
  presentation: {
    laneLabels: { serial: 'Serial (without)', parallel: 'Parallel (with)' },
    failures: [{ label: 'Show the failure case', knob: 'dependent', value: 5 }],
    verdict: ({ serial: a, parallel: b }) =>
      b.metrics.ticks < a.metrics.ticks
        ? b.metrics.cost <= a.metrics.cost
          ? 'Parallel is faster and not costlier here.'
          : 'Parallel is faster but costs more: you pay for speed.'
        : 'Parallel does not pay off here: no speed-up, and handoffs, merge and rework cost extra. The dependencies set the limit.',
  },
  knobs: {
    dependent: {
      label: 'Dependent steps (0 = all independent, 5 = a chain)',
      min: 0,
      max: 5,
      default: 1,
    },
    workers: { label: 'Parallel workers', min: 2, max: 5, default: 3 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${SUBTASKS} steps of 2–4 ticks, costing 1 unit per tick`,
    'A dependent step waits for the previous step, and the handoff costs 1 tick and 1 unit',
    'Each extra worker costs 1 unit to load context; the final merge costs 1 tick and 1 unit',
    'The merge gate fails if any step was dependent; each clash then costs 2 ticks and 2 units of rework',
    'Workers never fail and every step takes exactly its stated time',
  ],
  lanes: { serial, parallel },
})
