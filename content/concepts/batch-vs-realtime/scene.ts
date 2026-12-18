// Batch vs realtime: realtime calls at full price vs a discounted batch with a wait.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const REQUESTS = 8,
  FULL = 10,
  DISCOUNT = 0.5,
  LIVE_WAIT = 1, // seconds
  SECONDS_PER_HOUR = 3600 // all latency is in seconds
type K = { urgent: number; window: number; volume: number }
const draws = (rng: Rng) => Array.from({ length: REQUESTS }, () => rng.next())

function realtime(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'app', caption: 'every request is a realtime call' },
  ]
  draws(rng).forEach((_r, i) => {
    const call = `req-${i + 1}`
    events.push({
      t: i,
      kind: 'done',
      actor: 'app',
      target: call,
      caption: `${call} answered at once`,
      metrics: { cost: FULL * k.volume, latency: LIVE_WAIT },
    })
  })
  return events
}

function batch(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'app',
      caption: `every request joins a batch (${DISCOUNT * 100}% price)`,
    },
  ]
  draws(rng).forEach((r, i) => {
    const call = `req-${i + 1}`,
      urgent = r < k.urgent / 10,
      wait = k.window * SECONDS_PER_HOUR
    events.push({
      t: i,
      kind: 'done',
      actor: 'app',
      target: call,
      caption: urgent ? `${call}: user waits ${k.window}h` : `${call} cheap, ready later`,
      metrics: {
        cost: FULL * DISCOUNT * k.volume,
        latency: wait,
        rework: urgent ? 1 : 0,
      },
    })
  })
  return events
}

export default defineScene({
  roles: { without: 'realtime', with: 'batch' },
  claims: [
    {
      says: 'batch is cheaper for non-urgent work',
      knobs: { urgent: 0, window: 4, volume: 1 },
      measure: 'cost',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'batch is far slower when users are waiting',
      knobs: { urgent: 10, window: 4, volume: 1 },
      measure: 'latency',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { realtime: 'All realtime (without)', batch: 'All batch (with)' },
    failures: [{ label: 'Show the failure case: users are waiting', knob: 'urgent', value: 10 }],
    metrics: ['ticks', 'cost', 'latency', 'rework'],
    verdict: (t) => {
      const [a, b] = [t.realtime.metrics.cost, t.batch.metrics.cost]
      const note = `Cost: ${a.toFixed(0)} realtime, ${b.toFixed(0)} batch. Requests where a user waited for a batch result: ${t.batch.metrics.rework}.`
      if (t.batch.metrics.rework > 0)
        return `${note} Batch saved money but made interactive users wait: send urgent requests realtime.`
      return `${note} Batch saved money and nobody was waiting.`
    },
  },
  knobs: {
    urgent: {
      label: 'Chance a request has a user waiting (0-10)',
      min: 0,
      max: 10,
      default: 0,
    },
    window: { label: 'Hours until a batch finishes', min: 1, max: 24, default: 4 },
    volume: { label: 'Size of each request (1-5)', min: 1, max: 5, default: 1 },
  },
  assumptions: [
    `Toy model, not a benchmark or a price list: ${REQUESTS} requests, base cost ${FULL} units each`,
    `Batch costs ${DISCOUNT * 100}% of realtime; real discounts and turnaround vary by provider and change`,
    `Latency is in seconds in both lanes: a realtime call answers in ${LIVE_WAIT} second; a batch request waits the window in hours x ${SECONDS_PER_HOUR} (4 hours = 14400 seconds)`,
    'Every batch request waits the full window; real batches may finish earlier',
    'Each request has a chance of 10% per urgent point of having a user waiting; such a request counts as rework',
    'Answer quality is the same in both lanes',
  ],
  lanes: { realtime, batch },
})
