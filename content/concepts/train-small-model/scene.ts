// Batch lesson: prompting a large model vs paying once to fine-tune a small one.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const MAX = 8,
  LARGE = 5,
  SMALL = 1,
  WRONG = 'answer is wrong'
type K = { volume: number; examples: number; drift: number }
const draws = (rng: Rng, k: K) =>
  Array.from({ length: k.volume }, () => ({ off: rng.next() < k.drift / 10, luck: rng.next() }))

function large(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'large',
      caption: `a large model with a prompt answers each request (cost ${LARGE}, no set-up)`,
    },
  ]
  draws(rng, k).forEach((d, i) => {
    const bad = d.luck < 0.08
    events.push({
      t: i + 1,
      kind: 'done',
      actor: 'large',
      target: `req-${i + 1}`,
      caption: bad ? `req-${i + 1} ${WRONG}` : `req-${i + 1} is correct`,
      metrics: bad ? { cost: LARGE, rework: 1 } : { cost: LARGE },
    })
  })
  return events
}

function small(rng: Rng, k: K): SimEvent[] {
  const train = 6 + 2 * k.examples
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'small',
      caption: `fine-tune a small model on ${k.examples * 50} labelled examples`,
    },
    {
      t: 1,
      kind: 'work',
      actor: 'small',
      caption: `training run costs ${train} up front`,
      metrics: { cost: train },
    },
  ]
  draws(rng, k).forEach((d, i) => {
    const p = d.off ? 0.7 : 0.45 - 0.035 * k.examples // chance of a wrong answer
    const bad = d.luck < Math.max(0.05, p)
    events.push({
      t: i + 2,
      kind: 'done',
      actor: 'small',
      target: `req-${i + 1}`,
      caption: bad
        ? `req-${i + 1} ${WRONG}${d.off ? ': the input is unlike the training data' : ''}`
        : `req-${i + 1} is correct`,
      metrics: bad ? { cost: SMALL, rework: 1 } : { cost: SMALL },
    })
  })
  return events
}

const wrong = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.caption?.includes(WRONG)).length

export default defineScene({
  roles: { without: 'large', with: 'small' },
  claims: [
    {
      says: 'a fine-tuned model pays back at volume',
      knobs: { volume: 8, examples: 8, drift: 0 },
      measure: 'cost',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'it does not pay back at low volume',
      knobs: { volume: 2, examples: 8, drift: 0 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'drift makes it wrong more often',
      knobs: { volume: 8, examples: 8, drift: 8 },
      measure: 'rework',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { large: 'Prompt a large model (without)', small: 'Fine-tuned small model (with)' },
    failures: [
      { label: 'Show the failure case: live inputs drift', knob: 'drift', value: 8 },
      { label: 'Show the failure case: low volume', knob: 'volume', value: 2 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const [a, b] = [wrong(t.large), wrong(t.small)]
      const [ca, cb] = [t.large.metrics.cost, t.small.metrics.cost]
      const note = `Wrong answers: ${a} large, ${b} small. Total cost: ${ca} vs ${cb}.`
      if (b >= a + 3)
        return `${note} The small model was cheap but wrong too often: its training data did not match these inputs.`
      if (cb >= ca) return `${note} The training cost was not paid back at this volume.`
      return `${note} The small model paid back its training cost at this volume without losing much quality.`
    },
  },
  knobs: {
    volume: { label: 'Requests to answer (1-8)', min: 1, max: MAX, default: 8 },
    examples: { label: 'Labelled training examples (0-10, so 0-500)', min: 0, max: 10, default: 6 },
    drift: {
      label: 'Share of live inputs unlike the training data (0-10)',
      min: 0,
      max: 10,
      default: 1,
    },
  },
  assumptions: [
    "Toy model, not a benchmark: each request stands for a batch of many real ones, so the small model's gap to the large one compounds",
    `Large model: cost ${LARGE} per request, wrong 8% of the time, no set-up. Small model: cost ${SMALL} per request`,
    'Training costs 6 plus 2 per 50 examples. With few examples the small model errs often even on familiar inputs (45% minus 3.5 points per 50 examples, never below 5%)',
    'A request unlike the training data is answered wrongly 70% of the time by the small model',
    "The small model's own benchmark would look good because it is run on training-like data; this scene shows the live view",
  ],
  lanes: { large, small },
})
