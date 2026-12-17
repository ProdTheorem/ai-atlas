// Batch 3 lesson: answering every query fresh vs reusing answers to similar queries.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const QUERIES = 8
const BAD = 'wrong cached answer'
const FRESH = 5 // cost of a model call
const MS = { fresh: 1500, lookup: 50 } // latency
type K = { repeats: number; strictness: number }
// Draw first so both lanes see the same queries. `prior`: a similar query was asked before; `same`: it really means the same thing.
const draws = (rng: Rng, k: K) =>
  Array.from({ length: QUERIES }, () => {
    const prior = rng.next() < k.repeats / 10
    const same = rng.next() < 0.6
    return { prior, same, score: (same ? 8 : 6) + (rng.next() - 0.5) * 5 } // noisy similarity score
  })

function none(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'app',
      caption: `no cache: every query calls the model (cost ${FRESH}, 2 ticks)`,
    },
  ]
  let t = 0
  draws(rng, k).forEach((_, i) => {
    const q = `query-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'app',
      target: q,
      caption: `model answers ${q}`,
      metrics: { cost: FRESH, latency: MS.fresh },
    })
    events.push({
      t: t + 2,
      kind: 'done',
      actor: 'app',
      target: q,
      caption: `${q} answered fresh`,
      metrics: { quality: 1 },
    })
    t += 2
  })
  events.push({ t, kind: 'done', actor: 'app', caption: 'Done: always fresh, always full price' })
  return events
}

function cache(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'app',
      caption: 'semantic cache: look up a similar earlier query first (cost 0.2, 1 tick)',
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const q = `query-${i + 1}`
    const hit = d.prior && d.score >= k.strictness
    events.push({
      t,
      kind: 'work',
      actor: 'app',
      target: q,
      caption: `cache looks up ${q}${d.prior ? ` (best match scores ${d.score.toFixed(1)})` : ' (nothing similar yet)'}`,
      metrics: { cost: 0.2, latency: MS.lookup },
    })
    t += 1
    if (hit) {
      events.push({
        t,
        kind: 'done',
        actor: 'app',
        target: q,
        caption: d.same
          ? `${q} served from cache: correct and cheap`
          : `${q} served a ${BAD}: it only looked similar`,
        metrics: { quality: d.same ? 1 : 0 },
      })
    } else {
      events.push({
        t,
        kind: 'work',
        actor: 'app',
        target: q,
        caption: `cache miss: model answers ${q}`,
        metrics: { cost: FRESH, latency: MS.fresh },
      })
      events.push({
        t: t + 2,
        kind: 'done',
        actor: 'app',
        target: q,
        caption: `${q} answered fresh`,
        metrics: { quality: 1 },
      })
      t += 2
    }
  })
  events.push({ t, kind: 'done', actor: 'app', caption: 'Done: some answers were reused' })
  return events
}

const bad = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.kind === 'done' && e.caption?.includes(BAD)).length

export default defineScene({
  roles: { without: 'none', with: 'cache' },
  measures: {
    wrongHits: bad,
  },
  claims: [
    {
      says: 'a semantic cache is cheaper on repeats',
      knobs: { repeats: 8, strictness: 5 },
      measure: 'cost',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'a loose threshold serves wrong answers',
      knobs: { repeats: 10, strictness: 0 },
      measure: 'wrongHits',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { repeats: 10, strictness: 8 } },
      by: 5,
    },
    {
      says: 'a semantic cache cuts latency on repeats',
      knobs: { repeats: 8, strictness: 5 },
      measure: 'latency',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'a loose threshold costs quality',
      knobs: { repeats: 10, strictness: 0 },
      measure: 'quality',
      lane: 'with',
      is: 'less',
      than: 'without',
      by: 5,
    },
  ],
  presentation: {
    laneLabels: { none: 'No cache (without)', cache: 'Semantic cache (with)' },
    failures: [
      { label: 'Show the failure case: loose threshold', knob: 'strictness', value: 0 },
      { label: 'Show where it helps: strict threshold', knob: 'strictness', value: 8 },
    ],
    metrics: ['quality', 'latency', 'cost'],
    verdict: (t) => {
      const b = bad(t.cache)
      const note = `Wrong cached answers: ${b}. Cost: ${t.none.metrics.cost} fresh vs ${t.cache.metrics.cost} cached.`
      if (b >= 2)
        return `${note} The threshold is too loose: similar-looking queries got someone else's answer.`
      return `${note} Cheaper and faster, with no wrong answers served.`
    },
  },
  knobs: {
    repeats: {
      label: 'How often a similar query was asked before (0 = never, 10 = always)',
      min: 0,
      max: 10,
      default: 6,
    },
    strictness: {
      label: 'Similarity threshold (0 = anything matches, 10 = near identical only)',
      min: 0,
      max: 10,
      default: 5,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${QUERIES} queries; a similar earlier query exists with chance 10% per repeat point`,
    '60% of those earlier queries really mean the same thing; the rest only look alike',
    'The similarity score is 8 for a true match and 6 for a lookalike, plus noise of up to +-2.5; a hit needs a score at or above the threshold',
    `A fresh call costs ${FRESH} and 2 ticks; a lookup costs 0.2 and 1 tick, and is paid on a miss too`,
    `Latency: ${MS.fresh} ms per model call, ${MS.lookup} ms per lookup; quality is 1 point per correct answer served`,
    'Stale answers and cache invalidation are not modelled',
  ],
  lanes: { none, cache },
})
