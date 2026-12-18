// Lesson: after a dropped connection, a blind retry vs checking the action's state by a stable id.
import { defineScene, type SimEvent, type Timeline } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const ACTIONS = 6
const DUP = 'duplicate created'
type K = { drops: number; race: number }
// Draws come first and in a fixed order, so both lanes see the same drops and races.
const draws = (rng: Rng) =>
  Array.from({ length: ACTIONS }, () => ({ drop: rng.next(), race: rng.next() }))

function run(rng: Rng, k: K, reconcile: boolean): SimEvent[] {
  const a = 'agent'
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: a,
      caption: reconcile ? 'tracks each action as a state' : 'retries whenever a call fails',
    },
  ]
  let t = 0
  draws(rng).forEach((d, i) => {
    const pr = `PR-${i + 1}`
    events.push({
      t: ++t,
      kind: 'work',
      actor: a,
      target: pr,
      caption: reconcile ? `${pr} Planned, then Submitted` : `${pr} create call sent`,
      metrics: { cost: 1 },
    })
    if (d.drop >= k.drops / 10) {
      events.push({
        t: ++t,
        kind: 'done',
        actor: a,
        target: pr,
        caption: `${pr} Confirmed`,
      })
      return
    }
    // The call succeeded on the server, but the reply was lost.
    events.push({
      t: ++t,
      kind: 'wait',
      actor: a,
      target: pr,
      caption: reconcile ? `${pr} connection dropped: Outcome unknown` : `${pr} connection dropped`,
    })
    if (!reconcile) {
      events.push({
        t: ++t,
        kind: 'work',
        actor: a,
        target: pr,
        caption: `${pr} ${DUP}`,
        metrics: { cost: 1, rework: 1 },
      })
      return
    }
    events.push({
      t: ++t,
      kind: 'work',
      actor: a,
      target: pr,
      caption: `${pr} queried by stable id`,
      metrics: { cost: 1 },
    })
    if (d.race < k.race / 10) {
      // The existence check ran before a concurrent run's write landed.
      events.push({
        t: ++t,
        kind: 'work',
        actor: a,
        target: pr,
        caption: `${pr} check raced: ${DUP}`,
        metrics: { cost: 1, rework: 1 },
      })
    } else {
      events.push({
        t: ++t,
        kind: 'done',
        actor: a,
        target: pr,
        caption: `${pr} found: Confirmed`,
      })
    }
  })
  events.push({ t: t + 1, kind: 'done', actor: a, caption: 'Done: all actions settled' })
  return events
}

const duplicates = (tl: Timeline) => tl.events.filter((e) => e.caption?.endsWith(DUP)).length

export default defineScene({
  roles: { without: 'blind', with: 'reconciling' },
  measures: { duplicates },
  claims: [
    {
      says: 'state tracking creates fewer duplicates than blind retry',
      knobs: { drops: 6, race: 0 },
      measure: 'duplicates',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'a racing concurrent run brings the duplicates back',
      knobs: { drops: 6, race: 10 },
      measure: 'duplicates',
      lane: 'with',
      is: 'equal',
      than: 'without',
    },
    {
      says: 'blind retry needs more cleanup',
      knobs: { drops: 6, race: 0 },
      measure: 'rework',
      lane: 'without',
      is: 'more',
      than: 'with',
    },
  ],
  presentation: {
    laneLabels: { blind: 'Blind retry (without)', reconciling: 'State + id check (with)' },
    failures: [
      { label: 'Show the failure case: a concurrent run races the check', knob: 'race', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    metricLabels: { rework: 'Duplicate PRs' },
    verdict: ({ blind: a, reconciling: b }) => {
      const [x, y] = [duplicates(a), duplicates(b)]
      const note = `Duplicates: ${x} with blind retry, ${y} with the id check.`
      if (x > 0 && y >= x)
        return `${note} The check raced a concurrent run, so it did not help. Use an idempotency key.`
      return x === 0
        ? `${note} No call dropped, so there was nothing to reconcile.`
        : `${note} Checking state before retrying avoids the duplicates.`
    },
  },
  knobs: {
    drops: { label: 'Dropped replies (0 = none, 10 = every call)', min: 0, max: 10, default: 5 },
    race: {
      label: 'Concurrent-run race (0 = never, 10 = always)',
      min: 0,
      max: 10,
      default: 0,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${ACTIONS} "create PR" calls; every dropped call did succeed on the server`,
    'A dropped call is a lost reply, chance set by the first knob',
    'Blind retry sends the call again, so every dropped call becomes a duplicate to clean up',
    'The reconciling lane queries by a stable id and finds the original, at the price of one extra call',
    'The race knob is the chance that another run creates the item between the check and the retry',
  ],
  lanes: {
    blind: (rng, k) => run(rng, k as K, false),
    reconciling: (rng, k) => run(rng, k as K, true),
  },
})
