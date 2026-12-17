// Lesson: hand-tweaking a prompt vs letting a program tune it against an eval set. A small eval set gets overfit.
import { defineScene, type SimEvent, type Timeline } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const BASE = 0.5 // accuracy of the starting prompt
const HELD = 20 // unseen cases used to judge the final prompt
const HAND_TWEAKS = 3
const HAND_LOOK = 3 // cases a person checks by eye per tweak
const PER_ROUND = 4
const QUIRK_AT = 3 // eval cases a quirk rule can cover before it stops paying
const OVERFIT = 'looks great, fails unseen cases'
type K = { evalSize: number; rounds: number }
// A candidate prompt: a real gain, plus a quirk rule that only fits the eval cases it was tuned on.
const candidate = (rng: Rng) => ({ gain: rng.next() * 0.3 - 0.05, quirk: rng.next() * 0.4 })
const count = (rng: Rng, n: number, p: number) =>
  Array.from({ length: n }, () => rng.next() < p).filter(Boolean).length
const clamp = (p: number) => Math.min(0.95, Math.max(0.05, p))
const heldOut = (gain: number, quirk: number) => Math.round(clamp(BASE + gain - quirk * 0.4) * HELD)

function hand(rng: Rng): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'engineer', caption: 'engineer edits the prompt by hand' },
  ]
  let best = { score: -1, held: 0 }
  for (let i = 0; i < HAND_TWEAKS; i++) {
    const c = candidate(rng)
    c.gain = c.gain / 2 // a hand edit is a small change, so its gain is half as large
    const score = count(rng, HAND_LOOK, clamp(BASE + c.gain))
    events.push({
      t: i + 1,
      kind: 'work',
      actor: 'engineer',
      target: `tweak-${i + 1}`,
      caption: `tweak ${i + 1} looks right on ${score}/${HAND_LOOK}`,
      metrics: { cost: 1 },
    })
    if (score > best.score) best = { score, held: heldOut(c.gain, 0) }
  }
  events.push({
    t: HAND_TWEAKS + 1,
    kind: 'done',
    actor: 'engineer',
    caption: `ships best tweak: ${best.held}/${HELD} unseen`,
    metrics: { quality: best.held },
  })
  return events
}

function optimizer(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'optimizer',
      caption: `optimizer scores prompts on ${k.evalSize} cases`,
    },
  ]
  const fit = Math.min(1, QUIRK_AT / k.evalSize)
  let best = { score: -1, held: 0 }
  for (let r = 1; r <= k.rounds; r++) {
    for (let j = 0; j < PER_ROUND; j++) {
      const c = candidate(rng)
      const score = count(rng, k.evalSize, clamp(BASE + c.gain + c.quirk * fit))
      if (score > best.score) best = { score, held: heldOut(c.gain, c.quirk) }
    }
    events.push({
      t: r,
      kind: 'work',
      actor: 'optimizer',
      target: `round-${r}`,
      caption: `round ${r}: best ${best.score}/${k.evalSize}`,
      metrics: { cost: Math.ceil(k.evalSize / 3) },
    })
  }
  events.push({
    t: k.rounds + 1,
    kind: 'done',
    actor: 'optimizer',
    caption: `best prompt: ${best.held}/${HELD} unseen${best.held < HELD * BASE ? ': overfit' : ''}`,
    metrics: { quality: best.held },
  })
  return events
}

const overfit = (tl: Timeline) => tl.events.filter((e) => e.caption?.endsWith(': overfit')).length

export default defineScene({
  roles: { without: 'hand', with: 'optimizer' },
  measures: { overfit },
  claims: [
    {
      says: 'with a big eval set the optimizer beats hand-tweaking on unseen cases',
      knobs: { evalSize: 40, rounds: 5 },
      measure: 'quality',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'with a tiny eval set the optimizer is worse on unseen cases',
      knobs: { evalSize: 3, rounds: 6 },
      measure: 'quality',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'tuning against the eval set costs more than hand-tweaking',
      knobs: { evalSize: 12, rounds: 3 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
      eachSeed: true,
    },
  ],
  presentation: {
    laneLabels: { hand: 'Hand-tweaked (without)', optimizer: 'Tuned on an eval set (with)' },
    failures: [{ label: 'Show the failure case: tiny eval set', knob: 'evalSize', value: 3 }],
    metrics: ['quality', 'cost'],
    verdict: ({ hand: a, optimizer: b }) =>
      (b.metrics.quality ?? 0) > (a.metrics.quality ?? 0)
        ? `Unseen cases right: ${a.metrics.quality} by hand, ${b.metrics.quality} tuned. The eval set was big enough to trust.`
        : `Unseen cases right: ${a.metrics.quality} by hand, ${b.metrics.quality} tuned. The optimizer fit the few eval cases and ${OVERFIT}.`,
  },
  knobs: {
    evalSize: { label: 'Cases in the eval set', min: 3, max: 40, default: 30 },
    rounds: { label: 'Optimizer rounds (4 prompts each)', min: 1, max: 6, default: 3 },
  },
  assumptions: [
    `Toy model, not a benchmark: the starting prompt is right ${BASE * 100}% of the time; each candidate adds a real gain of -5 to +15 points`,
    `Each candidate also carries a quirk rule: it raises the eval score on the cases it was tuned on, but it costs unseen cases, and covers fewer cases the bigger the set (full effect at ${QUIRK_AT} cases or fewer)`,
    `The engineer tries ${HAND_TWEAKS} general tweaks, checking ${HAND_LOOK} cases by eye each; the optimizer tries ${PER_ROUND} prompts per round`,
    `Both ship the candidate with the best eval score; quality is the true number right out of ${HELD} unseen cases`,
    'Cost is 1 per hand tweak and one third of the eval-set size per optimizer round',
  ],
  lanes: { hand, optimizer },
})
