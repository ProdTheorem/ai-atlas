// Batch lesson: shipping agent output unchecked vs a human review gate with fatigue.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const N = 10,
  SHIPPED = 'ships with a defect'
type K = { defects: number; reviewShare: number; fatigue: number }
const draws = (rng: Rng, k: K) =>
  Array.from({ length: N }, () => ({
    bad: rng.next() < k.defects / 10,
    pick: rng.next(),
    luck: rng.next(),
  }))

function auto(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'agent',
      caption: 'every output ships as soon as the agent finishes',
    },
  ]
  draws(rng, k).forEach((d, i) =>
    events.push({
      t: i + 1,
      kind: 'done',
      actor: 'agent',
      target: `out-${i + 1}`,
      caption: d.bad ? `out-${i + 1} ${SHIPPED}` : `out-${i + 1} ships fine`,
      metrics: d.bad ? { cost: 1, rework: 1 } : { cost: 1 },
    }),
  )
  return events
}

function reviewed(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'reviewer',
      caption: `a person reviews about ${k.reviewShare * 10}% of outputs (2 ticks each); fatigue lowers their catch rate`,
    },
  ]
  let t = 0,
    seen = 0
  draws(rng, k).forEach((d, i) => {
    const o = `out-${i + 1}`
    t += 1
    if (d.pick >= k.reviewShare / 10) {
      events.push({
        t,
        kind: 'done',
        actor: 'agent',
        target: o,
        caption: d.bad ? `${o} ${SHIPPED}: it was not picked for review` : `${o} ships fine`,
        metrics: d.bad ? { cost: 1, rework: 1 } : { cost: 1 },
      })
      return
    }
    const catchP = Math.max(0.05, 0.9 - 0.04 * k.fatigue * seen)
    seen += 1
    t += 2
    if (d.bad && d.luck < catchP)
      events.push({
        t,
        kind: 'gate-fail',
        actor: 'reviewer',
        target: o,
        caption: `${o} reviewed: the person catches the defect (catch rate ${Math.round(catchP * 100)}%)`,
        metrics: { cost: 3, defectsCaught: 1 },
      })
    else
      events.push({
        t,
        kind: 'gate-pass',
        actor: 'reviewer',
        target: o,
        caption: d.bad
          ? `${o} reviewed but ${SHIPPED}: the tired reviewer approved it (catch rate ${Math.round(catchP * 100)}%)`
          : `${o} reviewed and approved`,
        metrics: d.bad ? { cost: 3, rework: 1 } : { cost: 3 },
      })
  })
  return events
}

const shipped = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.caption?.includes(SHIPPED)).length

export default defineScene({
  roles: { without: 'auto', with: 'reviewed' },
  measures: {
    tiredApprovals: (tl) =>
      tl.events.filter((e) => e.caption?.includes('tired reviewer approved')).length,
  },
  claims: [
    {
      says: 'the review gate catches defects',
      knobs: { defects: 5, reviewShare: 10, fatigue: 0 },
      measure: 'defectsCaught',
      lane: 'with',
      is: 'more',
      than: 0,
    },
    {
      says: 'fatigue lets defects through',
      knobs: { defects: 8, reviewShare: 10, fatigue: 10 },
      measure: 'tiredApprovals',
      lane: 'with',
      is: 'more',
      than: 0,
    },
  ],
  presentation: {
    laneLabels: { auto: 'Ship unchecked (without)', reviewed: 'Human review gate (with)' },
    failures: [
      { label: 'Show the failure case: tired reviewer', knob: 'fatigue', value: 10 },
      { label: 'Show where it helps: review a share', knob: 'reviewShare', value: 5 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: (t) => {
      const [a, b] = [shipped(t.auto), shipped(t.reviewed)]
      const note = `Defects shipped: ${a} unchecked, ${b} with review. Time: ${t.auto.metrics.ticks} vs ${t.reviewed.metrics.ticks} ticks.`
      if (t.reviewed.events.some((e) => e.caption?.includes('tired reviewer approved')))
        return `${note} Review was on, but a tired reviewer approved defects: attention, not the gate, was the limit.`
      if (b < a) return `${note} The gate caught defects before they shipped, at the price of time.`
      return `${note} Few defects here, so the review mostly added waiting.`
    },
  },
  knobs: {
    defects: { label: 'Share of outputs with a defect (0-10)', min: 0, max: 10, default: 4 },
    reviewShare: { label: 'Share of outputs sent to review (0-10)', min: 0, max: 10, default: 10 },
    fatigue: { label: 'Reviewer fatigue per review in a row (0-10)', min: 0, max: 10, default: 2 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${N} outputs; each has a defect with chance 10% per defect point`,
    'A review takes 2 ticks and costs 3; shipping unchecked costs 1 and no wait',
    'A reviewer catches a defect with chance 90% minus 4 points per fatigue point for each review already done (never below 5%)',
    'Outputs are picked for review at random; real routing by risk would do better',
    'Caught defects are fixed elsewhere; the fix is not counted',
  ],
  lanes: { auto, reviewed },
})
