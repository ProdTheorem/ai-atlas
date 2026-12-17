// Batch 2 lesson: sending every task to a large model vs a small one.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const TASKS = 8
const WRONG = 'answer is wrong'
const MS = { large: 2000, small: 500 } // latency per task
type K = { difficulty: number; gap: number }
// Draw first so both lanes see the same tasks and the same luck.
const draws = (rng: Rng, k: K) =>
  Array.from({ length: TASKS }, () => ({ hard: rng.next() < k.difficulty / 10, luck: rng.next() }))

function large(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'large',
      caption: `large model takes every task (${k.gap}x the price, 2 ticks each)`,
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const task = `task-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'large',
      target: task,
      caption: `large model works on ${d.hard ? 'hard' : 'easy'} ${task}`,
      metrics: { cost: k.gap, latency: MS.large },
    })
    const wrong = d.luck < 0.05
    events.push({
      t: t + 2,
      kind: 'done',
      actor: 'large',
      target: task,
      caption: wrong ? `${task} ${WRONG}` : `${task} is correct`,
      metrics: { quality: wrong ? 0 : 1 },
    })
    t += 2
  })
  events.push({ t, kind: 'done', actor: 'large', caption: 'Done: every task used the large model' })
  return events
}

function small(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'small',
      caption: 'small model takes every task (1x the price, 1 tick each)',
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const task = `task-${i + 1}`
    const wrong = d.luck < (d.hard ? 0.65 : 0.1)
    events.push({
      t,
      kind: 'work',
      actor: 'small',
      target: task,
      caption: `small model works on ${d.hard ? 'hard' : 'easy'} ${task}`,
      metrics: { cost: 1, latency: MS.small },
    })
    events.push({
      t: t + 1,
      kind: 'done',
      actor: 'small',
      target: task,
      caption: wrong
        ? `${task} ${WRONG}${d.hard ? ': too hard for the small model' : ''}`
        : `${task} is correct`,
      metrics: { quality: wrong ? 0 : 1 },
    })
    t += 1
  })
  events.push({ t, kind: 'done', actor: 'small', caption: 'Done: every task used the small model' })
  return events
}

const wrong = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.kind === 'done' && e.caption?.includes(WRONG)).length

export default defineScene({
  roles: { without: 'large', with: 'small' },
  measures: {
    wrong,
  },
  claims: [
    {
      says: 'a small model is cheaper',
      knobs: { difficulty: 5, gap: 5 },
      measure: 'cost',
      lane: 'with',
      is: 'less',
      than: 'without',
      eachSeed: true,
    },
    {
      says: 'a small model is wrong more on hard tasks',
      knobs: { difficulty: 10, gap: 5 },
      measure: 'wrong',
      lane: 'with',
      is: 'more',
      than: 'without',
      by: 20,
    },
    {
      says: 'a small model answers faster',
      measure: 'latency',
      lane: 'with',
      is: 'less',
      than: 'without',
      eachSeed: true,
    },
    {
      says: 'on easy tasks the small model loses little quality',
      knobs: { difficulty: 0, gap: 5 },
      measure: 'quality',
      lane: 'with',
      is: 'more',
      than: 'without',
      by: -10,
    },
    {
      says: 'on hard tasks the small model loses quality',
      knobs: { difficulty: 10, gap: 5 },
      measure: 'quality',
      lane: 'with',
      is: 'less',
      than: 'without',
      by: 20,
    },
  ],
  presentation: {
    laneLabels: { large: 'Large model (without)', small: 'Small model (with)' },
    failures: [
      { label: 'Show the failure case: hard tasks', knob: 'difficulty', value: 10 },
      { label: 'Show where it helps: easy tasks', knob: 'difficulty', value: 0 },
    ],
    metrics: ['quality', 'latency', 'cost'],
    verdict: (t) => {
      const [a, b] = [wrong(t.large), wrong(t.small)]
      const note = `Wrong answers: ${a} with the large model, ${b} with the small. Cost: ${t.large.metrics.cost} vs ${t.small.metrics.cost}.`
      if (b >= a + 3)
        return `${note} The small model is cheap but too weak for this mix: the savings cost correctness.`
      return `${note} The small model is good enough here, at a fraction of the price.`
    },
  },
  knobs: {
    difficulty: {
      label: 'Share of hard tasks (0 = all easy, 10 = all hard)',
      min: 0,
      max: 10,
      default: 3,
    },
    gap: { label: 'Price gap (large costs this many times more)', min: 2, max: 10, default: 5 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${TASKS} tasks; each is hard with chance 10% per difficulty point`,
    'The large model is wrong 5% of the time on any task and takes 2 ticks; the small one takes 1 tick',
    'The small model is wrong 10% of the time on easy tasks and 65% on hard ones',
    'Wrong answers ship unchecked in both lanes; no routing or fallback (that is a separate lesson)',
    'Cost is per task: 1 for the small model, the price gap for the large one',
    `Latency is ${MS.large} ms per task for the large model and ${MS.small} ms for the small; quality is 1 point per correct answer`,
  ],
  lanes: { large, small },
})
