// Batch lesson: full-price prompts vs a cached prefix. Expiry and prefix edits break the cache.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const CALLS = 8,
  PROMPT = 10,
  TTL = 5
type K = { prefix: number; gap: number; churn: number }
const draws = (rng: Rng) => Array.from({ length: CALLS }, () => rng.next())

function plain(_rng: Rng, _k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'app',
      caption: `every call sends the full prompt (${PROMPT} units)`,
    },
  ]
  for (let i = 0; i < CALLS; i++)
    events.push({
      t: i,
      kind: 'done',
      actor: 'app',
      target: `call-${i + 1}`,
      caption: `call-${i + 1} pays full price`,
      metrics: { cost: PROMPT },
    })
  return events
}

function cached(rng: Rng, k: K): SimEvent[] {
  const pre = (PROMPT * k.prefix) / 10,
    rest = PROMPT - pre
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'app',
      caption: `the first ${pre.toFixed(0)} units are a cached prefix (write costs 1.25x, read costs 0.1x, lifetime ${TTL} min)`,
    },
  ]
  let warm = false
  draws(rng).forEach((r, i) => {
    const call = `call-${i + 1}`,
      edited = r < k.churn / 10,
      expired = i > 0 && k.gap > TTL
    if (warm && !edited && !expired) {
      events.push({
        t: i,
        kind: 'done',
        actor: 'app',
        target: call,
        caption: `${call} reads the cached prefix: cheap`,
        metrics: { cost: pre * 0.1 + rest },
      })
    } else {
      const why = !warm
        ? 'first call writes the cache'
        : edited
          ? 'the prefix was edited: cache miss, rewrite'
          : `the ${k.gap}-minute gap outlived the ${TTL}-minute cache: rewrite`
      events.push({
        t: i,
        kind: 'done',
        actor: 'app',
        target: call,
        caption: `${call}: ${why}`,
        metrics: { cost: pre * 1.25 + rest, rework: warm ? 1 : 0 },
      })
    }
    warm = true
  })
  return events
}

export default defineScene({
  roles: { without: 'plain', with: 'cached' },
  claims: [
    {
      says: 'caching a stable prefix is cheaper',
      knobs: { prefix: 8, gap: 1, churn: 0 },
      measure: 'cost',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'caching costs more when calls are far apart',
      knobs: { prefix: 8, gap: 8, churn: 0 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { plain: 'No caching (without)', cached: 'Cached prefix (with)' },
    failures: [
      { label: 'Show the failure case: prefix keeps changing', knob: 'churn', value: 9 },
      { label: 'Show the failure case: calls too far apart', knob: 'gap', value: 8 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const [a, b] = [t.plain.metrics.cost, t.cached.metrics.cost]
      const note = `Cost: ${a.toFixed(0)} without caching, ${b.toFixed(0)} with it. Cache misses after the first call: ${t.cached.metrics.rework}.`
      if (b >= a)
        return `${note} The cache cost more than it saved: misses keep paying the write premium.`
      return `${note} Caching saved money because the prefix stayed stable and calls came close together.`
    },
  },
  knobs: {
    prefix: {
      label: 'Share of the prompt that is a stable prefix (0-10)',
      min: 0,
      max: 10,
      default: 8,
    },
    gap: { label: 'Minutes between calls (cache lifetime is 5)', min: 0, max: 10, default: 1 },
    churn: {
      label: 'Chance the prefix is edited before a call (0-10)',
      min: 0,
      max: 10,
      default: 0,
    },
  },
  assumptions: [
    `Toy model, not a benchmark or a price list: ${CALLS} calls, a prompt of ${PROMPT} units, output cost ignored`,
    'A cache write costs 1.25x the prefix price and a cache read costs 0.1x; the uncached part is always full price. Real prices differ by provider and change',
    `The cache lasts ${TTL} minutes; a gap longer than that expires it before the next call`,
    'An edit anywhere in the prefix is a full miss; each edit has chance 10% per churn point',
    'No effect on answer quality, only on cost',
  ],
  lanes: { plain, cached },
})
