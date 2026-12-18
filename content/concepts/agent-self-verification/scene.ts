// Batch lesson: an agent that reports done vs one that runs checks on its own work.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const CHANGES = 5
type K = { bugs: number; coverage: number }
const draws = (rng: Rng, k: K) =>
  Array.from({ length: CHANGES }, () => ({
    caught: rng.next() < k.coverage / 10,
    bug: rng.next() < k.bugs / 10,
  }))

function run(rng: Rng, k: K, verify: boolean): SimEvent[] {
  const actor = 'agent'
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor,
      caption: verify ? 'runs tests before done' : 'reports done unchecked',
    },
  ]
  let t = 0
  let shipped = 0
  draws(rng, k).forEach((d, i) => {
    const target = `change-${i + 1}`
    t += 1
    events.push({
      t,
      kind: 'work',
      actor,
      target,
      caption: `${target} written`,
      metrics: { cost: 1 },
    })
    if (verify) {
      t += 1
      events.push({
        t,
        kind: 'work',
        actor,
        target,
        caption: `${target} checks run`,
        metrics: { cost: 1 },
      })
      if (d.bug && d.caught) {
        t += 1
        events.push({
          t,
          kind: 'work',
          actor,
          target,
          caption: `${target} bug caught, fixed`,
          metrics: { cost: 1 },
        })
        t += 1
        events.push({ t, kind: 'done', actor, target, caption: `${target} fixed, reviewed fine` })
        return
      }
    }
    if (d.bug) shipped++
    t += 1
    events.push(
      d.bug
        ? {
            t,
            kind: 'gate-fail',
            actor,
            target,
            caption: `${target} bug reaches review`,
            metrics: { cost: 3, rework: 1 },
          }
        : { t, kind: 'done', actor, target, caption: `${target} reviewed fine` },
    )
  })
  events.push({
    t: t + 1,
    kind: 'done',
    actor,
    caption: `Done: ${shipped} ${shipped === 1 ? 'bug' : 'bugs'} shipped to review`,
  })
  return events
}

export default defineScene({
  roles: { without: 'unchecked', with: 'verified' },
  claims: [
    {
      says: 'checks send fewer bugs to review',
      knobs: { bugs: 6, coverage: 9 },
      measure: 'rework',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'weak checks add cost and catch nothing',
      knobs: { bugs: 6, coverage: 0 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { unchecked: 'Reports done (without)', verified: 'Runs its own checks (with)' },
    failures: [
      { label: 'Show the failure case: weak checks', knob: 'coverage', value: 0 },
      { label: 'Show where it helps: strong checks', knob: 'coverage', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const [a, b] = [t.unchecked.metrics.rework, t.verified.metrics.rework]
      const note = `Bugs reaching review: ${a} unchecked, ${b} verified. Cost: ${t.unchecked.metrics.cost} vs ${t.verified.metrics.cost}.`
      if (b >= a && t.verified.metrics.cost > t.unchecked.metrics.cost)
        return `${note} The checks caught nothing, so the extra runs were wasted.`
      if (b < a) return `${note} The checks caught bugs before you saw them.`
      return `${note} Few bugs here, so the checks changed little.`
    },
  },
  knobs: {
    bugs: { label: 'Share of changes with a bug (0-10)', min: 0, max: 10, default: 5 },
    coverage: { label: 'How many bugs the checks catch (0-10)', min: 0, max: 10, default: 8 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${CHANGES} changes; each has a bug with chance 10% per bug point`,
    'Writing a change costs 1; running checks costs 1; fixing a caught bug costs 1',
    'A bug that reaches review costs 3 (your time and a redo) and counts as rework',
    'Checks catch a bug with chance 10% per coverage point; false greens are what the missed bugs represent',
  ],
  lanes: { unchecked: (rng, k) => run(rng, k, false), verified: (rng, k) => run(rng, k, true) },
})
