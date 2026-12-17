// Batch 3 lesson: temperature 0 (same answer every run) vs a higher temperature.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const RUNS = 6
const OFF = 'off-target'
type K = { temperature: number; variety: number }
const draws = (rng: Rng) => Array.from({ length: RUNS }, () => ({ roll: rng.next() }))

function greedy(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'model',
      caption: 'temperature 0: the model always picks its most likely answer',
    },
  ]
  let t = 0
  draws(rng).forEach((_, i) => {
    const run = `run-${i + 1}`
    const dup = i > 0 && k.variety >= 5
    events.push({
      t,
      kind: 'work',
      actor: 'model',
      target: run,
      caption: `model answers ${run}`,
      metrics: { cost: 1 },
    })
    events.push({
      t: t + 1,
      kind: 'done',
      actor: 'model',
      target: run,
      caption: dup
        ? `${run} repeats run-1: no new idea (wasted run)`
        : `${run} gives the same reliable answer`,
      metrics: dup ? { rework: 1 } : undefined,
    })
    t += 1
  })
  events.push({
    t,
    kind: 'done',
    actor: 'model',
    caption: 'Done: repeatable, but never anything new',
  })
  return events
}

function sampled(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'model',
      caption: `temperature ${k.temperature}: the model samples from less likely answers too`,
    },
  ]
  let t = 0
  const p = 0.05 * k.temperature * (1 - 0.7 * (k.variety / 10)) // varied output is less costly when variety is wanted
  draws(rng).forEach((d, i) => {
    const run = `run-${i + 1}`
    const bad = d.roll < p
    events.push({
      t,
      kind: 'work',
      actor: 'model',
      target: run,
      caption: `model answers ${run}`,
      metrics: { cost: 1 },
    })
    events.push({
      t: t + 1,
      kind: 'done',
      actor: 'model',
      target: run,
      caption: bad
        ? `${run} is ${OFF}: a low-probability word led it astray`
        : `${run} is fine${k.variety >= 5 ? ' and different from the others' : ''}`,
      metrics: bad ? { rework: 1 } : undefined,
    })
    t += 1
  })
  events.push({ t, kind: 'done', actor: 'model', caption: 'Done: varied, with some risk' })
  return events
}

const off = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.kind === 'done' && e.caption?.includes(OFF)).length

export default defineScene({
  roles: { without: 'greedy', with: 'sampled' },
  claims: [
    {
      says: 'high temperature hurts factual tasks',
      knobs: { temperature: 10, variety: 0 },
      measure: 'rework',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'some temperature helps brainstorming',
      knobs: { temperature: 5, variety: 10 },
      measure: 'rework',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { greedy: 'Temperature 0 (without)', sampled: 'Higher temperature (with)' },
    failures: [
      { label: 'Show the failure case: very high temperature', knob: 'temperature', value: 10 },
      { label: 'Show where it helps: a brainstorming task', knob: 'variety', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const [a, b] = [t.greedy.metrics.rework, t.sampled.metrics.rework]
      const note = `Wasted or off-target runs: ${a} at temperature 0, ${b} at the higher setting (${off(t.sampled)} off-target).`
      if (b > a)
        return `${note} The task wants one right answer, so the extra randomness only adds errors.`
      return `${note} The task wants variety, so sampling pays off.`
    },
  },
  knobs: {
    temperature: {
      label: 'Temperature (0 = always the top answer, 10 = very random)',
      min: 0,
      max: 10,
      default: 5,
    },
    variety: {
      label: 'How much the task wants variety (0 = one right answer, 10 = brainstorm)',
      min: 0,
      max: 10,
      default: 0,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${RUNS} runs of the same prompt`,
    'At temperature 0 every run gives the same output; it is a wasted run when the task wants variety (variety 5 or more)',
    'At a higher setting a run is off-target with chance 5% per temperature point, reduced by up to 70% when variety is wanted',
    'Real models are not perfectly repeatable at temperature 0 on all hardware; this lesson ignores that',
  ],
  lanes: { greedy, sampled },
})
