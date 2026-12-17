// Batch 3 lesson: diving straight in vs writing a plan first.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const STEPS = 6
const TURN = 'wrong turn'
type K = { complexity: number; planQuality: number }
// Draw first so both lanes see the same steps and the same luck.
const draws = (rng: Rng) => ({
  flaw: rng.next(),
  steps: Array.from({ length: STEPS }, () => rng.next()),
})

function dive(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'agent',
      caption: 'agent starts straight away, deciding as it goes',
    },
  ]
  let t = 0
  const p = 0.04 + 0.05 * k.complexity
  draws(rng).steps.forEach((r, i) => {
    const step = `step-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'agent',
      target: step,
      caption: `agent does ${step}`,
      metrics: { cost: 1 },
    })
    if (r < p) {
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: step,
        caption: `${step}: a ${TURN}, found late and redone (2 extra ticks)`,
        metrics: { rework: 1, cost: 1 },
      })
      t += 3
    } else {
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: step,
        caption: `${step} is fine`,
      })
      t += 1
    }
  })
  events.push({ t, kind: 'done', actor: 'agent', caption: 'Done' })
  return events
}

function plan(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'agent',
      caption: 'agent writes a plan first (2 ticks), then follows it',
    },
  ]
  const d = draws(rng)
  const flawed = d.flaw < ((10 - k.planQuality) / 10) * 0.8
  events.push({
    t: 0,
    kind: 'work',
    actor: 'agent',
    target: 'plan',
    caption: 'agent writes the plan',
    metrics: { cost: 1 },
  })
  events.push(
    gate(
      2,
      'plan',
      !flawed,
      flawed ? 'Plan looks reasonable but has a hidden flaw (nobody notices yet)' : 'Plan is sound',
    ),
  )
  let t = 2
  const p = flawed ? 0.04 + 0.05 * k.complexity : (0.04 + 0.05 * k.complexity) * 0.3
  d.steps.forEach((r, i) => {
    const step = `step-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'agent',
      target: step,
      caption: `agent follows the plan for ${step}`,
      metrics: { cost: 1 },
    })
    if (r < p) {
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: step,
        caption: `${step}: a ${TURN}${flawed ? ' caused by the flawed plan' : ''}, redone (2 extra ticks)`,
        metrics: { rework: 1, cost: 1 },
      })
      t += 3
    } else {
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: step,
        caption: `${step} is fine`,
      })
      t += 1
    }
  })
  events.push({ t, kind: 'done', actor: 'agent', caption: 'Done' })
  return events
}

export default defineScene({
  roles: { without: 'dive', with: 'plan' },
  measures: {
    gates: (tl) => tl.events.filter((e) => e.kind.startsWith('gate')).length,
  },
  claims: [
    {
      says: 'planning is faster on complex tasks',
      knobs: { complexity: 9, planQuality: 10 },
      measure: 'ticks',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'planning is slower on trivial tasks',
      knobs: { complexity: 0, planQuality: 10 },
      measure: 'ticks',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'the plan is checked at a gate',
      knobs: { complexity: 5, planQuality: 5 },
      measure: 'gates',
      lane: 'with',
      is: 'more',
      than: 0,
    },
  ],
  presentation: {
    laneLabels: { dive: 'Dive in (without)', plan: 'Plan first (with)' },
    failures: [
      { label: 'Show the failure case: simple task', knob: 'complexity', value: 0 },
      { label: 'Show the failure case: a bad plan', knob: 'planQuality', value: 0 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const [a, b] = [t.dive, t.plan]
      const note = `Finished in ${a.metrics.ticks} ticks diving in vs ${b.metrics.ticks} planning first; wrong turns: ${a.metrics.rework} vs ${b.metrics.rework}.`
      if (b.metrics.ticks > a.metrics.ticks)
        return `${note} Planning did not pay for itself here: it cost more time than it saved.`
      return `${note} The plan saved more rework than it cost.`
    },
  },
  knobs: {
    complexity: {
      label: 'Task complexity (0 = trivial, 10 = many hidden dependencies)',
      min: 0,
      max: 10,
      default: 7,
    },
    planQuality: { label: 'Plan quality (0 = flawed, 10 = sound)', min: 0, max: 10, default: 8 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${STEPS} steps; each step is a wrong turn with chance 4% + 5% per complexity point when diving in`,
    'Each wrong turn costs 2 extra ticks of rework',
    'A sound plan cuts the wrong-turn chance to 30%; writing the plan costs 2 ticks',
    'A flawed plan (more likely at low quality) removes that benefit, and is followed faithfully: no one reviews it',
  ],
  lanes: { dive, plan },
})
