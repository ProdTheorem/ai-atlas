// Batch 2 lesson: asking for JSON in prose vs constraining output to a schema.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const CALLS = 6
const WRONG = 'ships a wrong value'
// Draw first so both lanes see the same calls, format drift and wrong values.
const draws = (rng: Rng, k: { fields: number; ambiguity: number }) =>
  Array.from({ length: CALLS }, () => ({
    drift: rng.next() < 0.04 * k.fields,
    wrong: rng.next() < 0.02 + 0.05 * k.ambiguity,
  }))

function freeText(rng: Rng, k: { fields: number; ambiguity: number }): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'agent',
      caption: 'agent asks for JSON in the prompt and parses the reply',
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const call = `call-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'agent',
      target: call,
      caption: `agent calls the model for ${call}`,
      metrics: { cost: 1 },
    })
    t += 1
    if (d.drift) {
      events.push({
        t,
        kind: 'wait',
        actor: 'agent',
        target: call,
        caption: `${call} reply has prose around the JSON: parser fails, retry (1 rework)`,
        metrics: { cost: 2, rework: 1 },
      })
      t += 1
    }
    events.push({
      t,
      kind: 'done',
      actor: 'agent',
      target: call,
      caption: d.wrong ? `${call} parses but ${WRONG}` : `${call} parses fine`,
    })
    t += 1
  })
  events.push({
    t,
    kind: 'done',
    actor: 'agent',
    caption: 'Done: every reply was parsed by hand-written code',
  })
  return events
}

function schema(rng: Rng, k: { fields: number; ambiguity: number }): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'agent',
      caption: 'agent sends a schema; decoding is constrained to it',
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const call = `call-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'agent',
      target: call,
      caption: `agent calls the model for ${call} (schema adds a little cost)`,
      metrics: { cost: 1.5 },
    })
    t += 1
    events.push(
      gate(
        t,
        call,
        true,
        d.drift
          ? `Schema gate: ${call} would have drifted, constrained decoding kept it valid`
          : `Schema gate passes ${call}: shape is valid`,
        d.drift ? { defectsCaught: 1 } : undefined,
      ),
    )
    events.push({
      t: t + 1,
      kind: 'done',
      actor: 'agent',
      target: call,
      caption: d.wrong ? `${call} is valid JSON but ${WRONG}` : `${call} is valid and correct`,
    })
    t += 2
  })
  events.push({ t, kind: 'done', actor: 'agent', caption: 'Done: every reply matched the schema' })
  return events
}

const wrongOf = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.kind === 'done' && e.caption?.includes(WRONG)).length

export default defineScene({
  roles: { without: 'freeText', with: 'schema' },
  measures: {
    wrongValues: wrongOf,
  },
  claims: [
    {
      says: 'free text needs retries',
      knobs: { fields: 10, ambiguity: 10 },
      measure: 'rework',
      lane: 'without',
      is: 'more',
      than: 0,
    },
    {
      says: 'a schema removes retries',
      knobs: { fields: 10, ambiguity: 10 },
      measure: 'rework',
      lane: 'with',
      is: 'equal',
      than: 0,
    },
    {
      says: 'the schema check catches bad shapes',
      knobs: { fields: 10, ambiguity: 10 },
      measure: 'defectsCaught',
      lane: 'with',
      is: 'more',
      than: 0,
    },
    {
      says: 'valid shapes can still hold wrong values',
      knobs: { fields: 10, ambiguity: 10 },
      measure: 'wrongValues',
      lane: 'with',
      is: 'more',
      than: 0,
    },
  ],
  presentation: {
    laneLabels: { freeText: 'Free text (without)', schema: 'Schema (with)' },
    failures: [
      { label: 'Show the failure case: valid but wrong', knob: 'ambiguity', value: 10 },
      { label: 'Show where it helps: wide schema', knob: 'fields', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: (t) => {
      const [a, b] = [wrongOf(t.freeText), wrongOf(t.schema)]
      const retries = t.freeText.metrics.rework
      const note = `Parse failures: ${retries} with free text, 0 with the schema. Wrong values shipped: ${a} vs ${b}.`
      if (b >= 3)
        return `${note} The schema guarantees shape, not truth: the values are still wrong, so check them separately.`
      if (retries === 0) return `${note} Nothing drifted, so the schema was small overhead.`
      return `${note} The schema removes the retries.`
    },
  },
  knobs: {
    fields: {
      label: 'Fields in the output (more fields, more format drift)',
      min: 1,
      max: 10,
      default: 5,
    },
    ambiguity: {
      label: 'Ambiguity of the task (0 = clear, 10 = vague)',
      min: 0,
      max: 10,
      default: 3,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${CALLS} model calls; both lanes see the same draws`,
    'Free text drifts out of format with chance 4% per field; a drift costs one retry (2 cost, 1 rework)',
    'Constrained decoding never drifts, but each call costs 1.5 instead of 1',
    'A value is wrong with chance 2% + 5% per ambiguity point, in both lanes: a schema cannot see it',
    'Wrong values are only counted, never fixed',
  ],
  lanes: { freeText, schema },
})
