// Batch lesson: a router that picks a model per task vs one big model for everything.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const TASKS = 8
const WRONG = 'answer is wrong'
const OVERHEAD = 0.5 // router cost per task, in small-model units
const BIG_COST = 5
type K = { difficulty: number; threshold: number }
// Draw first so both lanes see the same tasks and the same luck.
const draws = (rng: Rng, k: K) =>
  Array.from({ length: TASKS }, () => {
    const hard = rng.next() < k.difficulty / 10
    return { hard, luck: rng.next(), score: (hard ? 7 : 3) + (rng.next() - 0.5) * 6 } // noisy difficulty estimate
  })

function big(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'big',
      caption: `big model takes every task (cost ${BIG_COST})`,
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const task = `task-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'big',
      target: task,
      caption: `big model works on ${d.hard ? 'hard' : 'easy'} ${task}`,
      metrics: { cost: BIG_COST },
    })
    events.push({
      t: t + 2,
      kind: 'done',
      actor: 'big',
      target: task,
      caption: d.luck < 0.05 ? `${task} ${WRONG}` : `${task} is correct`,
      ...(d.luck < 0.05 ? {} : { metrics: { quality: 1 } }),
    })
    t += 2
  })
  events.push({ t, kind: 'done', actor: 'big', caption: 'Done: every task used the big model' })
  return events
}

function routed(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'router',
      caption: `router scores each task first (cost ${OVERHEAD})`,
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const task = `task-${i + 1}`
    const toSmall = d.score < k.threshold
    events.push({
      t,
      kind: 'work',
      actor: 'router',
      target: task,
      caption: `${task} scores ${d.score.toFixed(1)}: ${toSmall ? 'small' : 'big'} model`,
      metrics: { cost: OVERHEAD },
    })
    t += 1
    const dur = toSmall ? 1 : 2
    const bad = toSmall ? d.luck < (d.hard ? 0.65 : 0.1) : d.luck < 0.05
    events.push({
      t,
      kind: 'work',
      actor: toSmall ? 'small' : 'big',
      target: task,
      caption: `${toSmall ? 'small' : 'big'} model works on ${d.hard ? 'hard' : 'easy'} ${task}`,
      metrics: { cost: toSmall ? 1 : BIG_COST },
    })
    events.push({
      t: t + dur,
      kind: 'done',
      actor: toSmall ? 'small' : 'big',
      target: task,
      caption: bad
        ? `${task} ${WRONG}${toSmall && d.hard ? ': hard task misjudged' : ''}`
        : `${task} is correct`,
      ...(bad ? {} : { metrics: { quality: 1 } }),
    })
    t += dur
  })
  events.push({ t, kind: 'done', actor: 'router', caption: 'Done: every task was routed' })
  return events
}

const wrong = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.kind === 'done' && e.caption?.includes(WRONG)).length

export default defineScene({
  roles: { without: 'big', with: 'routed' },
  measures: {
    wrong,
  },
  claims: [
    {
      says: 'routing saves cost on a mixed workload',
      knobs: { difficulty: 3, threshold: 5 },
      measure: 'cost',
      lane: 'with',
      is: 'less',
      than: 'without',
      eachSeed: true,
    },
    {
      says: 'a lazy router ships wrong answers on hard tasks',
      knobs: { difficulty: 10, threshold: 10 },
      measure: 'wrong',
      lane: 'with',
      is: 'more',
      than: 'without',
      by: 20,
    },
  ],
  presentation: {
    laneLabels: { big: 'One big model (without)', routed: 'Router (with)' },
    failures: [
      { label: 'Show the failure case: lazy router', knob: 'threshold', value: 10 },
      { label: 'Show where it helps: balanced router', knob: 'threshold', value: 5 },
    ],
    metrics: ['ticks', 'cost', 'quality'],
    metricLabels: { quality: 'Correct answers' },
    verdict: (t) => {
      const [a, b] = [wrong(t.big), wrong(t.routed)]
      const [ca, cb] = [t.big.metrics.cost, t.routed.metrics.cost]
      const [qa, qb] = [t.big.metrics.quality ?? 0, t.routed.metrics.quality ?? 0]
      const note = `Correct answers: ${qa} with one big model, ${qb} routed (wrong: ${a} vs ${b}). Cost: ${ca} vs ${cb}.`
      if (b >= a + 3)
        return `${note} The router sent hard tasks down the weak path: the savings cost correctness.`
      if (cb >= ca)
        return `${note} Routing saved nothing here: the overhead and big-model detours cancel the gain.`
      return `${note} Routing saved money without costing much quality.`
    },
  },
  knobs: {
    difficulty: {
      label: 'Share of hard tasks (0 = all easy, 10 = all hard)',
      min: 0,
      max: 10,
      default: 3,
    },
    threshold: {
      label: 'Routing threshold (higher sends more tasks to the small model)',
      min: 0,
      max: 10,
      default: 5,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${TASKS} tasks; each is hard with chance 10% per difficulty point`,
    `Big model: cost ${BIG_COST}, 2 ticks, wrong 5% of the time. Small model: cost 1, 1 tick, wrong 10% on easy and 65% on hard tasks`,
    `The router adds cost ${OVERHEAD} and 1 tick per task; its difficulty score is the true level (3 easy, 7 hard) plus noise of up to +-3`,
    'A task goes to the small model when its score is below the threshold; wrong answers ship unchecked in both lanes',
    'No fallback or retry on the big model (a checked chain is a separate lesson)',
  ],
  lanes: { big, routed },
})
