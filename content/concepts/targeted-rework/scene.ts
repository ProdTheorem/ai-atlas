// Lesson: one unit fails verification; send everything back vs send back only that unit with scope.
import { defineScene, type SimEvent, type Timeline } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const UNITS = ['spec', 'code', 'tests', 'docs', 'release']
const BROKEN = 'breaks in the rewrite'
type K = { upstream: number; fragility: number }
// Draws come first, so both lanes see the same failing unit and the same breakages.
function draws(rng: Rng) {
  const failed = 1 + Math.floor(rng.next() * (UNITS.length - 1)) // never the spec itself
  return { failed, cause: rng.next(), breaks: UNITS.map(() => rng.next()) }
}

function without(rng: Rng, k: K): SimEvent[] {
  const a = 'agent'
  const d = draws(rng)
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: a, caption: 'sends all units back to rewrite' },
    gate(1, UNITS[d.failed], false, `${UNITS[d.failed]} fails verification`),
  ]
  let t = 2
  UNITS.forEach((u, i) => {
    events.push({
      t: t++,
      kind: 'work',
      actor: a,
      target: u,
      caption: `${u} rewritten from scratch`,
      metrics: { cost: 2, rework: 1 },
    })
    if (i !== d.failed && d.breaks[i] < k.fragility / 10)
      events.push({
        t: t++,
        kind: 'work',
        actor: a,
        target: u,
        caption: `${u} ${BROKEN}`,
        metrics: { cost: 2, rework: 1 },
      })
  })
  events.push(gate(t, 'all', true, 'Everything verified again'))
  events.push({ t: t + 1, kind: 'done', actor: a, caption: 'Done: all five rewritten' })
  return events
}

function targeted(rng: Rng, k: K): SimEvent[] {
  const a = 'agent'
  const d = draws(rng)
  const bad = UNITS[d.failed]
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: a, caption: 'returns only the failing unit' },
    gate(1, bad, false, `${bad} fails verification`),
    {
      t: 2,
      kind: 'message',
      actor: a,
      target: bad,
      caption: `${bad} returned: reason, evidence, scope`,
    },
    {
      t: 3,
      kind: 'work',
      actor: a,
      target: bad,
      caption: `${bad} reworked within scope`,
      metrics: { cost: 2, rework: 1 },
    },
  ]
  let t = 4
  if (d.cause >= k.upstream / 10) {
    events.push(gate(t++, bad, true, `${bad} passes; the rest stay verified`))
  } else {
    events.push(gate(t++, bad, false, `${bad} fails again: cause is upstream`))
    events.push({
      t: t++,
      kind: 'message',
      actor: a,
      target: 'spec',
      caption: 'spec assumption wrong: downstream invalidated',
    })
    UNITS.forEach((u) =>
      events.push({
        t: t++,
        kind: 'work',
        actor: a,
        target: u,
        caption: `${u} redone on the new assumption`,
        metrics: { cost: 2, rework: 1 },
      }),
    )
    events.push(gate(t++, 'all', true, 'Everything verified again'))
  }
  events.push({ t, kind: 'done', actor: a, caption: 'Done: only affected units redone' })
  return events
}

const broken = (tl: Timeline) => tl.events.filter((e) => e.caption?.endsWith(BROKEN)).length

export default defineScene({
  roles: { without: 'rewriteAll', with: 'targeted' },
  measures: { broken },
  claims: [
    {
      says: 'scoped rework costs less rework than rewriting everything',
      knobs: { upstream: 0, fragility: 4 },
      measure: 'rework',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'rewriting everything breaks verified work',
      knobs: { upstream: 0, fragility: 6 },
      measure: 'broken',
      lane: 'without',
      is: 'more',
      than: 'with',
    },
    {
      says: 'an upstream cause makes scoped rework fail first and cost more',
      knobs: { upstream: 10, fragility: 4 },
      measure: 'rework',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { upstream: 0, fragility: 4 } },
    },
  ],
  presentation: {
    laneLabels: { rewriteAll: 'Rewrite everything (without)', targeted: 'Targeted rework (with)' },
    failures: [
      { label: 'Show the failure case: the cause is upstream', knob: 'upstream', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: ({ rewriteAll: a, targeted: b }) => {
      const note = `Rework steps: ${a.metrics.rework} rewriting everything, ${b.metrics.rework} targeted.`
      if (b.metrics.rework >= 5)
        return `${note} The cause was upstream, so scoping the fix to one unit wasted a pass first.`
      return `${note} Only the failing unit moved; verified units were left alone.`
    },
  },
  knobs: {
    upstream: {
      label: 'Chance the real cause is upstream (0-10)',
      min: 0,
      max: 10,
      default: 0,
    },
    fragility: {
      label: 'Chance a rewrite breaks a verified unit (0-10)',
      min: 0,
      max: 10,
      default: 4,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${UNITS.length} units in order (${UNITS.join(', ')}); one later unit fails verification`,
    'Every rewrite costs 2 units and counts as 1 rework',
    'Rewriting a verified unit breaks it with the fragility chance, and then it needs another rewrite',
    'The targeted lane sends back reason, evidence and scope, and fixes the unit in one pass',
    'If the cause is the spec, the first fix fails; then the spec and everything after it are redone',
  ],
  lanes: {
    rewriteAll: (rng, k) => without(rng, k as K),
    targeted: (rng, k) => targeted(rng, k as K),
  },
})
