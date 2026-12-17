// Batch lesson: final-output logs vs step-level traces (with sampling).
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const REQS = 6,
  UNTRACED = 'no trace for this one'
type K = { steps: number; bugRate: number; sampling: number }
const draws = (rng: Rng, k: K) =>
  Array.from({ length: REQS }, () => ({
    bad: rng.next() < k.bugRate / 10,
    step: 1 + Math.floor(rng.next() * k.steps),
    sampled: rng.next() < k.sampling / 10,
  }))

function logsOnly(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'team',
      caption: 'only the final answer of each request is logged',
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const req = `req-${i + 1}`
    t += 1
    events.push({
      t,
      kind: 'work',
      actor: 'app',
      target: req,
      caption: `${req} runs ${k.steps} steps`,
      metrics: { cost: 0 },
    })
    if (!d.bad)
      events.push({
        t,
        kind: 'done',
        actor: 'app',
        target: req,
        caption: `${req} answers correctly`,
      })
    else {
      t += k.steps
      events.push({
        t,
        kind: 'gate-fail',
        actor: 'team',
        target: req,
        caption: `${req} answered wrong: the team re-runs all ${k.steps} steps by hand to find the cause`,
        metrics: { cost: k.steps, rework: 1 },
      })
    }
  })
  return events
}

function traced(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'team',
      caption: `every step is traced on ${k.sampling * 10}% of requests (overhead 0.1 per step)`,
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const req = `req-${i + 1}`
    t += 1
    events.push({
      t,
      kind: 'work',
      actor: 'app',
      target: req,
      caption: d.sampled
        ? `${req} runs ${k.steps} steps with a trace`
        : `${req} runs ${k.steps} steps, ${UNTRACED}`,
      metrics: { cost: d.sampled ? 0.1 * k.steps : 0 },
    })
    if (!d.bad)
      events.push({
        t,
        kind: 'done',
        actor: 'app',
        target: req,
        caption: `${req} answers correctly`,
      })
    else if (d.sampled) {
      t += 1
      events.push({
        t,
        kind: 'gate-pass',
        actor: 'team',
        target: req,
        caption: `${req} answered wrong: the trace shows step ${d.step} went wrong`,
        metrics: { cost: 1, defectsCaught: 1 },
      })
    } else {
      t += k.steps
      events.push({
        t,
        kind: 'gate-fail',
        actor: 'team',
        target: req,
        caption: `${req} answered wrong, ${UNTRACED}: the team re-runs all ${k.steps} steps by hand`,
        metrics: { cost: k.steps, rework: 1 },
      })
    }
  })
  return events
}

export default defineScene({
  roles: { without: 'logsOnly', with: 'traced' },
  measures: {
    untraced: (tl) => tl.events.filter((e) => e.caption?.includes(UNTRACED)).length,
  },
  claims: [
    {
      says: 'traces cut debugging cost',
      knobs: { steps: 6, bugRate: 6, sampling: 10 },
      measure: 'cost',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'thin sampling leaves runs without a trace',
      knobs: { steps: 6, bugRate: 6, sampling: 1 },
      measure: 'untraced',
      lane: 'with',
      is: 'more',
      than: 0,
    },
  ],
  presentation: {
    laneLabels: { logsOnly: 'Final answers only (without)', traced: 'Step-level traces (with)' },
    failures: [
      { label: 'Show the failure case: traces sampled too thin', knob: 'sampling', value: 1 },
      { label: 'Show where it helps: trace everything', knob: 'sampling', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const [a, b] = [t.logsOnly.metrics.cost, t.traced.metrics.cost]
      const blind = t.traced.events.filter(
        (e) => e.caption?.includes(UNTRACED) && e.kind === 'gate-fail',
      ).length
      const note = `Effort spent: ${a.toFixed(1)} without traces, ${b.toFixed(1)} with them.`
      if (blind > 0)
        return `${note} ${blind} failures had no trace because sampling was too thin: the team fell back to guessing.`
      if (b < a) return `${note} Traces pointed straight at the failing step.`
      return `${note} Few failures here, so the tracing overhead did not pay back.`
    },
  },
  knobs: {
    steps: { label: 'Steps per request (2-8)', min: 2, max: 8, default: 5 },
    bugRate: { label: 'Share of requests that fail (0-10)', min: 0, max: 10, default: 4 },
    sampling: { label: 'Share of requests traced (0-10, so 0-100%)', min: 0, max: 10, default: 10 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${REQS} requests; each fails with chance 10% per bugRate point, at a random step`,
    'Without traces the cause is found by re-running every step by hand: effort equal to the number of steps',
    'A trace costs 0.1 per step of overhead on traced requests and finds the failing step with effort 1',
    'Which requests are traced is random at the sampling rate; real systems should always keep traces for errors',
    'Privacy and storage costs of traces are not modelled',
  ],
  lanes: { logsOnly, traced },
})
