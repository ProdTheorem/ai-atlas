// Lesson: fixing production bugs without new eval cases vs turning each into a labelled case.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const WEEKS = 8
const RETURNS = 'returns to production'

// Draw first so both lanes see the same weeks: which old bug (0 = none) a change brings back.
const comebacksOf = (rng: Rng, churn: number): number[] =>
  Array.from({ length: WEEKS }, (_, i) => {
    const comes = rng.next() < 0.1 + 0.07 * churn
    const which = rng.int(1, Math.max(1, i)) // one of the earlier bugs
    return i > 0 && comes ? which : 0
  })

function fixOnly(rng: Rng, k: { churn: number }): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'agent', caption: 'agent fixes bugs, adds no eval cases' },
  ]
  comebacksOf(rng, k.churn).forEach((back, i) => {
    const t = 1 + i * 2
    events.push({
      t,
      kind: 'work',
      actor: 'agent',
      target: `bug-${i + 1}`,
      caption: `week ${i + 1}: bug-${i + 1} fixed`,
      metrics: { cost: 1 },
    })
    if (back)
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: `bug-${back}`,
        caption: `bug-${back} ${RETURNS}`,
      })
  })
  return events
}

function flywheel(rng: Rng, k: { churn: number; labelling: number }): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'agent', caption: 'agent labels failures into the eval set' },
  ]
  const inSet = new Set<number>()
  comebacksOf(rng, k.churn).forEach((back, i) => {
    const t = 1 + i * 2
    const labelled = rng.next() < k.labelling / 10
    events.push({
      t,
      kind: 'work',
      actor: 'agent',
      target: `bug-${i + 1}`,
      caption: labelled
        ? `week ${i + 1}: bug-${i + 1} labelled, case added`
        : `week ${i + 1}: bug-${i + 1} logged, not labelled`,
      metrics: { cost: labelled ? 2 : 1 },
    })
    if (labelled) inSet.add(i + 1)
    if (!back) return
    if (inSet.has(back))
      events.push(
        gate(t + 1, `bug-${back}`, false, `Gate blocks bug-${back} returning`, {
          defectsCaught: 1,
          rework: 1,
        }),
      )
    else
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: `bug-${back}`,
        caption: `bug-${back} ${RETURNS}`,
      })
  })
  return events
}

const returned = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.caption?.endsWith(RETURNS)).length

export default defineScene({
  roles: { without: 'fixOnly', with: 'flywheel' },
  measures: { returned },
  claims: [
    {
      says: 'labelled failures stop bugs returning',
      knobs: { churn: 8, labelling: 10 },
      measure: 'returned',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'the gate blocks returning bugs',
      knobs: { churn: 8, labelling: 10 },
      measure: 'defectsCaught',
      lane: 'with',
      is: 'more',
      than: 0,
    },
    {
      says: 'logging without labelling changes nothing',
      knobs: { churn: 8, labelling: 0 },
      measure: 'returned',
      lane: 'with',
      is: 'equal',
      than: 'without',
    },
    {
      says: 'labelling costs more effort',
      knobs: { churn: 8, labelling: 10 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { fixOnly: 'Fix only (without)', flywheel: 'Flywheel (with)' },
    failures: [
      { label: 'Show the failure case: logged, never labelled', knob: 'labelling', value: 0 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: (t) => {
      const [x, y] = [returned(t.fixOnly), returned(t.flywheel)]
      const note = `Bugs back in production: ${x} fix-only, ${y} with the flywheel.`
      if (x === 0) return `${note} No old bug returned, so labelling was pure overhead.`
      if (y >= x) return `${note} Too few failures were labelled, so the gate had nothing to run.`
      return `${note} Each labelled failure became a test that held.`
    },
  },
  knobs: {
    churn: {
      label: 'Churn (0 = old bugs stay fixed, 10 = often return)',
      min: 0,
      max: 10,
      default: 6,
    },
    labelling: { label: 'Failures labelled (0 = none, 10 = all)', min: 0, max: 10, default: 8 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${WEEKS} weeks, one new production bug per week`,
    'Each week an old bug returns with chance 10% + 7% per churn point, from week 2',
    'A returning bug is blocked only if its failure was labelled into the eval set',
    'Labelling a failure costs 2, only logging it costs 1; a blocked bug costs 1 rework',
    'Labelled cases are correct and never go stale',
  ],
  lanes: { fixOnly, flywheel },
})
