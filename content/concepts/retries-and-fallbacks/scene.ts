// Batch lesson: one attempt vs capped retries with backoff plus a fallback model.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const REQS = 8,
  MAXTRY = 6
type K = { failRate: number; outage: number; retries: number }
const draws = (rng: Rng, k: K) =>
  Array.from({ length: REQS }, () => ({
    out: rng.next() < k.outage / 10,
    tries: Array.from({ length: MAXTRY }, () => rng.next() < k.failRate / 10),
    fb: rng.next(),
  }))

function single(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'app', caption: 'each request makes one attempt' },
  ]
  draws(rng, k).forEach((d, i) => {
    const ok = !d.out && !d.tries[0]
    events.push({
      t: i,
      kind: 'done',
      actor: 'app',
      target: `req-${i + 1}`,
      caption: ok ? `req-${i + 1} succeeds` : `req-${i + 1} FAILED: the user sees an error`,
      metrics: ok ? { cost: 1 } : { cost: 1, rework: 1 },
    })
  })
  return events
}

function resilient(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'app',
      caption: `retry up to ${k.retries} times with waits of 1, 2, 4... ticks, then fall back to a cheaper model`,
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const req = `req-${i + 1}`
    let tries = 0,
      ok = false
    for (let a = 0; a <= k.retries && !ok; a++) {
      if (a > 0) {
        t += 2 ** (a - 1)
        events.push({
          t,
          kind: 'wait',
          actor: 'app',
          target: req,
          caption: `${req} waits ${2 ** (a - 1)} ticks, then retries (attempt ${a + 1})`,
          metrics: { cost: 1 },
        })
      }
      tries++
      ok = !d.out && !d.tries[a]
    }
    t += 1
    if (ok)
      events.push({
        t,
        kind: 'done',
        actor: 'app',
        target: req,
        caption: tries === 1 ? `${req} succeeds` : `${req} succeeds after ${tries} attempts`,
        metrics: tries === 1 ? { cost: 1 } : undefined,
      })
    else if (d.fb < 0.95)
      events.push({
        t,
        kind: 'gate-pass',
        actor: 'fallback',
        target: req,
        caption: `${req} falls back to the cheaper model after ${tries} failed attempts: a worse answer`,
        metrics: { cost: 0.5, rework: 0.5 },
      })
    else
      events.push({
        t,
        kind: 'done',
        actor: 'fallback',
        target: req,
        caption: `${req} FAILED: even the fallback failed`,
        metrics: { rework: 1 },
      })
  })
  return events
}

const fails = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.caption?.includes('FAILED')).length

export default defineScene({
  roles: { without: 'single', with: 'resilient' },
  measures: {
    fails,
  },
  claims: [
    {
      says: 'retries rescue blips',
      knobs: { failRate: 6, outage: 0, retries: 3 },
      measure: 'fails',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'an outage makes retries slow',
      knobs: { failRate: 3, outage: 10, retries: 5 },
      measure: 'ticks',
      lane: 'with',
      is: 'more',
      than: 'without',
      by: 100,
    },
  ],
  presentation: {
    laneLabels: { single: 'One attempt (without)', resilient: 'Retry and fall back (with)' },
    failures: [
      { label: 'Show the failure case: outage with many retries', knob: 'outage', value: 10 },
      { label: 'Show where it helps: brief blips', knob: 'failRate', value: 6 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const [a, b] = [fails(t.single), fails(t.resilient)]
      const note = `Failed requests: ${a} with one attempt, ${b} with retries and fallback. Time: ${t.single.metrics.ticks} vs ${t.resilient.metrics.ticks} ticks.`
      if (t.resilient.metrics.ticks >= t.single.metrics.ticks + 12)
        return `${note} The outage made every retry wait in vain: users waited much longer before the fallback answered.`
      if (b < a) return `${note} Retries rescued the brief errors.`
      return `${note} Few errors here, so the retry machinery changed little.`
    },
  },
  knobs: {
    failRate: { label: 'Chance an attempt fails at random (0-10)', min: 0, max: 10, default: 3 },
    outage: { label: 'Share of requests hitting an outage (0-10)', min: 0, max: 10, default: 1 },
    retries: { label: 'Maximum retries (0-5)', min: 0, max: 5, default: 3 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${REQS} requests; each attempt fails at random with chance 10% per failRate point`,
    'In an outage every attempt on the main model fails; each request is in one with chance 10% per outage point',
    'Backoff waits 1, 2, 4, 8 ticks (no jitter in this toy); each attempt costs 1',
    'The fallback model costs 0.5, succeeds 95% of the time and gives a worse answer (0.5 rework)',
    'Retries assume the call is safe to repeat; non-idempotent actions need more care',
  ],
  lanes: { single, resilient },
})
