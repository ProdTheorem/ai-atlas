// Lesson: one-shot generation vs a generate-and-critique loop with a stop condition.
import { defineScene, type SimEvent, type Timeline } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const CAP = 90 // the most this toy model can reach
const LITTLE = 3
const LITTLE_CAPTION = 'revision adds little'
// The first draft is drawn first, so both lanes start from the same quality.
const firstDraft = (rng: Rng) => Math.round(40 + rng.next() * 20)

function oneShot(rng: Rng): SimEvent[] {
  const a = 'agent'
  const q = firstDraft(rng)
  return [
    { t: 0, kind: 'spawn', actor: a, caption: 'agent answers in one shot' },
    {
      t: 0,
      kind: 'work',
      actor: a,
      target: 'draft',
      caption: 'agent writes the draft',
      metrics: { cost: 3, quality: q },
    },
    { t: 2, kind: 'done', actor: a, target: 'draft', caption: 'draft ships unreviewed' },
  ]
}

function loop(rng: Rng, k: { bar: number; maxRounds: number }): SimEvent[] {
  const a = 'agent'
  let q = firstDraft(rng)
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: a, caption: 'agent drafts, critic reviews' },
    {
      t: 0,
      kind: 'work',
      actor: a,
      target: 'draft',
      caption: 'agent writes the draft',
      metrics: { cost: 3, quality: q },
    },
  ]
  let t = 2
  for (let round = 1; round <= k.maxRounds; round++) {
    events.push({
      t,
      kind: 'work',
      actor: 'critic',
      target: 'draft',
      caption: `critic scores draft ${q}`,
      metrics: { cost: 1, rounds: 1 },
    })
    t += 1
    if (q >= k.bar) {
      events.push({ t, kind: 'done', actor: a, target: 'draft', caption: 'bar met: loop stops' })
      return events
    }
    const gain = Math.round((CAP - q) * (0.35 + 0.3 * rng.next()))
    q += gain
    events.push({
      t,
      kind: 'work',
      actor: a,
      target: 'draft',
      caption: gain < LITTLE ? LITTLE_CAPTION : `agent revises, +${gain}`,
      metrics: { cost: 2, quality: gain },
    })
    t += 2
  }
  events.push({ t, kind: 'done', actor: a, target: 'draft', caption: 'round cap hit: loop stops' })
  return events
}

const wasted = (tl: Timeline) => tl.events.filter((e) => e.caption === LITTLE_CAPTION).length

export default defineScene({
  roles: { without: 'oneShot', with: 'loop' },
  measures: { wasted },
  claims: [
    {
      says: 'a stopped loop ends with higher quality than one shot',
      knobs: { bar: 80, maxRounds: 4 },
      measure: 'quality',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'with no reachable stop, the loop costs more than one that stops at the bar',
      knobs: { bar: 100, maxRounds: 8 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { bar: 80, maxRounds: 8 } },
    },
    {
      says: 'with no reachable stop, late rounds add almost nothing',
      knobs: { bar: 100, maxRounds: 8 },
      measure: 'wasted',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { oneShot: 'One shot (without)', loop: 'Critique loop (with)' },
    failures: [
      {
        label: 'Show the failure case: no stop condition',
        knob: 'bar',
        value: 100,
      },
    ],
    metrics: ['ticks', 'cost', 'quality', 'rounds'],
    verdict: ({ oneShot: a, loop: b }) => {
      const note = `Quality ${a.metrics.quality} in one shot, ${b.metrics.quality} with the loop; cost ${a.metrics.cost} vs ${b.metrics.cost}.`
      if (wasted(b) >= 2)
        return `${note} Late rounds added almost nothing: the loop needed a stop condition.`
      return b.metrics.quality > a.metrics.quality
        ? `${note} The loop paid for itself and stopped in time.`
        : `${note} The loop did not help here.`
    },
  },
  knobs: {
    bar: {
      label: 'Quality bar to stop (100 = unreachable)',
      min: 50,
      max: 100,
      default: 80,
    },
    maxRounds: {
      label: 'Round cap',
      min: 1,
      max: 8,
      default: 4,
    },
  },
  assumptions: [
    'Toy model, not a benchmark: quality is a 0-100 score, and a first draft scores 40-60',
    'A draft costs 3, a critic review 1, a revision 2',
    `Each revision closes 35-65% of the gap to ${CAP}, so gains shrink every round`,
    'The critic scores accurately; real critics can be wrong or biased',
    'The loop stops when the score reaches the bar or the round cap is hit',
  ],
  lanes: { oneShot, loop },
})
