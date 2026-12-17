// Batch 1 lesson: spot-checking a fix vs running a regression eval set before shipping.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const CHANGES = 6
const LEAK = 'ships with a regression'
// Draw first so both lanes see the same changes and the same regressions.
const regressionsOf = (rng: Rng, fragility: number) =>
  Array.from({ length: CHANGES }, () => rng.next() < 0.05 * fragility + 0.05)

function vibes(rng: Rng, k: { fragility: number }): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'agent',
      caption: 'agent changes the prompt and spot-checks the case it fixed',
    },
  ]
  regressionsOf(rng, k.fragility).forEach((bad, i) => {
    const change = `change-${i + 1}`,
      t = i * 2
    events.push(
      {
        t,
        kind: 'work',
        actor: 'agent',
        target: change,
        caption: `agent makes ${change}`,
        metrics: { cost: 1 },
      },
      {
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: change,
        caption: bad
          ? `${change} fixes its case and ${LEAK}, unseen`
          : `${change} fixes its case, looks good`,
        metrics: { cost: 1 },
      },
    )
  })
  events.push({
    t: CHANGES * 2,
    kind: 'done',
    actor: 'agent',
    caption: 'Done: only the fixed cases were checked',
  })
  return events
}

function evalSet(rng: Rng, k: { fragility: number; coverage: number }): SimEvent[] {
  const catchRate = Math.min(0.95, 0.1 * k.coverage) // chance the set contains a case that breaks
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'agent',
      caption: `agent runs a ${k.coverage}-case eval set before shipping each change`,
    },
  ]
  let t = 0
  regressionsOf(rng, k.fragility).forEach((bad, i) => {
    const change = `change-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'agent',
      target: change,
      caption: `agent makes ${change}`,
      metrics: { cost: 1 },
    })
    t += 1
    const evalCost = 1 + Math.ceil(k.coverage / 3) // bigger sets cost more per run
    const caught = bad && rng.next() < catchRate
    t += Math.ceil(k.coverage / 3)
    if (caught) {
      events.push(
        gate(t, change, false, `Eval gate fails ${change}: a covered case regressed`, {
          cost: evalCost,
          defectsCaught: 1,
        }),
      )
      t += 1
      events.push({
        t,
        kind: 'work',
        actor: 'agent',
        target: change,
        caption: `agent reworks ${change} (1 rework)`,
        metrics: { cost: 2, rework: 1 },
      })
      t += 1
    } else {
      events.push(
        gate(
          t,
          change,
          true,
          bad
            ? `Eval gate passes ${change}, but it ${LEAK}: no case covered that area`
            : `Eval gate passes ${change}`,
          { cost: evalCost },
        ),
      )
    }
    events.push({
      t: t + 1,
      kind: 'done',
      actor: 'agent',
      target: change,
      caption: bad && !caught ? `${change} ${LEAK}` : `${change} ships clean`,
    })
    t += 1
  })
  events.push({ t, kind: 'done', actor: 'agent', caption: 'Done: every change ran the eval set' })
  return events
}

const leaked = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.kind === 'done' && e.caption?.endsWith(LEAK)).length

export default defineScene({
  roles: { without: 'vibes', with: 'evalSet' },
  measures: {
    gateFails: (tl) => tl.events.filter((e) => e.kind === 'gate-fail').length,
  },
  claims: [
    {
      says: 'a bigger eval set catches more',
      knobs: { fragility: 10, coverage: 9 },
      measure: 'defectsCaught',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { fragility: 10, coverage: 1 } },
    },
    {
      says: 'spot checks catch nothing',
      knobs: { fragility: 10, coverage: 1 },
      measure: 'defectsCaught',
      lane: 'without',
      is: 'equal',
      than: 0,
    },
    {
      says: 'the eval gate blocks regressions',
      knobs: { fragility: 10, coverage: 9 },
      measure: 'gateFails',
      lane: 'with',
      is: 'more',
      than: 0,
    },
  ],
  presentation: {
    laneLabels: { vibes: 'Spot checks (without)', evalSet: 'Eval gate (with)' },
    failures: [
      { label: 'Show the failure case: tiny eval set', knob: 'coverage', value: 1 },
      { label: 'Show where it helps: fragile prompt', knob: 'fragility', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: (t) => {
      const [x, y] = [leaked(t.vibes), leaked(t.evalSet)]
      const note = `Regressions shipped: ${x} with spot checks, ${y} with the eval gate.`
      if (x === 0) return `${note} Nothing broke, so the eval runs were pure overhead.`
      if (y >= x)
        return `${note} The eval set is too small to cover where the changes broke things: false confidence.`
      return `${note} The eval gate pays for itself.`
    },
  },
  knobs: {
    fragility: {
      label: 'Fragility (0 = fixes rarely break things, 10 = often)',
      min: 0,
      max: 10,
      default: 5,
    },
    coverage: { label: 'Eval set size (cases)', min: 1, max: 10, default: 7 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${CHANGES} changes; each breaks something else with chance 5% + 5% per fragility point`,
    'A spot check only looks at the case the change targeted, so it never sees a regression',
    'The eval set catches a regression with chance 10% per case (max 95%): more cases cover more areas',
    'Each eval run costs 1 + a third of the set size in cost and ticks; a failed gate costs 1 tick and 2 cost of rework',
    'Rework always fixes the regression it was sent back for',
  ],
  lanes: { vibes, evalSet },
})
