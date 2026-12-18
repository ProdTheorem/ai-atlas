// Lesson: handing work to the next agent as a full transcript vs a five-field package.
import { defineScene, type SimEvent, type Timeline } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const HANDOFFS = 3
const FIELDS = [
  'objective',
  'artifact reference',
  'criteria',
  'known limitations',
  'requested output',
]
const REPEAT = 'repeats a rejected approach'
type K = { chatter: number; omitted: number }
// Draws come first, so both lanes see the same chances.
const draws = (rng: Rng) =>
  Array.from({ length: HANDOFFS }, () => ({ buried: rng.next(), omit: rng.next() }))

function transcript(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'agent', caption: 'passes the whole conversation on' },
  ]
  let t = 0
  draws(rng).forEach((d, i) => {
    const next = `agent-${i + 2}`
    events.push({
      t: ++t,
      kind: 'message',
      actor: 'agent',
      target: next,
      caption: `full transcript sent to ${next}`,
      metrics: { cost: 1 + Math.ceil(k.chatter / 3) },
    })
    if (d.buried < k.chatter * 0.06)
      events.push({
        t: ++t,
        kind: 'work',
        actor: 'agent',
        target: next,
        caption: `${next} ${REPEAT}`,
        metrics: { cost: 2, rework: 1 },
      })
    else
      events.push({
        t: ++t,
        kind: 'work',
        actor: 'agent',
        target: next,
        caption: `${next} finds the decision`,
        metrics: { cost: 1 },
      })
  })
  events.push({ t: t + 1, kind: 'done', actor: 'agent', caption: 'Done: transcripts handed on' })
  return events
}

function pack(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'agent', caption: 'passes a five-field package' },
  ]
  let t = 0
  draws(rng).forEach((d, i) => {
    const next = `agent-${i + 2}`
    FIELDS.forEach((f, j) =>
      events.push({
        t: ++t,
        kind: 'message',
        actor: 'agent',
        target: next,
        caption: `${f} sent to ${next}`,
        metrics: j === 0 ? { cost: 1 } : undefined,
      }),
    )
    if (d.omit < k.omitted / 10)
      events.push({
        t: ++t,
        kind: 'work',
        actor: 'agent',
        target: next,
        caption: `${next} ${REPEAT}`,
        metrics: { cost: 2, rework: 1 },
      })
    else
      events.push({
        t: ++t,
        kind: 'work',
        actor: 'agent',
        target: next,
        caption: `${next} starts from the package`,
        metrics: { cost: 1 },
      })
  })
  events.push({ t: t + 1, kind: 'done', actor: 'agent', caption: 'Done: packages handed on' })
  return events
}

const repeats = (tl: Timeline) => tl.events.filter((e) => e.caption?.endsWith(REPEAT)).length

export default defineScene({
  roles: { without: 'transcript', with: 'package' },
  measures: { repeats },
  claims: [
    {
      says: 'a package is cheaper than a long transcript',
      knobs: { chatter: 8, omitted: 0 },
      measure: 'cost',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'a package that omits nothing causes fewer repeated mistakes',
      knobs: { chatter: 8, omitted: 0 },
      measure: 'repeats',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'a package that omits a key decision causes repeated mistakes',
      knobs: { chatter: 5, omitted: 10 },
      measure: 'repeats',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: {
      transcript: 'Whole conversation (without)',
      package: 'Five-field package (with)',
    },
    failures: [
      { label: 'Show the failure case: the package omits a decision', knob: 'omitted', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: ({ transcript: a, package: b }) => {
      const [x, y] = [repeats(a), repeats(b)]
      const note = `Repeated mistakes: ${x} with the transcript, ${y} with the package.`
      if (y > x)
        return `${note} The package left out a key decision, so the next agent redid rejected work.`
      return `${note} Cost: ${a.metrics.cost} against ${b.metrics.cost}. The package is shorter and carries what matters.`
    },
  },
  knobs: {
    chatter: { label: 'Conversation length (0 = short, 10 = long)', min: 0, max: 10, default: 5 },
    omitted: {
      label: 'Chance the package omits a key decision (0-10)',
      min: 0,
      max: 10,
      default: 0,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${HANDOFFS} handoffs to the next agent`,
    `The package has five fields: ${FIELDS.join(', ')}`,
    'Transcript cost grows with conversation length; a package costs 1',
    'In a transcript, a key decision is buried more often the longer the conversation (6% per point)',
    'A missed decision means the next agent repeats a rejected approach: 1 rework',
  ],
  lanes: {
    transcript: (rng, k) => transcript(rng, k as K),
    package: (rng, k) => pack(rng, k as K),
  },
})
