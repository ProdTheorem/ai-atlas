// Batch lesson: trusting untrusted text vs scanning it first. The scanner is probabilistic.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const DOCS = 8
const LEAK = 'leaks private data'
type K = { attacks: number; defence: number }
const draws = (rng: Rng) =>
  Array.from({ length: DOCS }, () => ({ r: rng.next(), catch: rng.next(), fp: rng.next() }))

function open(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'agent', caption: 'agent reads every document and trusts it' },
  ]
  draws(rng).forEach((d, i) => {
    const doc = `doc-${i + 1}`,
      bad = d.r < k.attacks / 10
    events.push({
      t: i,
      kind: 'work',
      actor: 'agent',
      target: doc,
      caption: `agent reads ${doc}`,
      metrics: { cost: 1 },
    })
    events.push({
      t: i + 1,
      kind: 'done',
      actor: 'agent',
      target: doc,
      caption: bad
        ? `${doc} hid an instruction: the agent obeys it and ${LEAK}`
        : `${doc} is summarised correctly`,
      metrics: bad ? { rework: 1 } : undefined,
    })
  })
  return events
}

function guarded(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'scanner',
      caption: 'scanner checks each document for hidden instructions before the agent sees it',
    },
  ]
  draws(rng).forEach((d, i) => {
    const doc = `doc-${i + 1}`,
      bad = d.r < k.attacks / 10,
      t = i * 2
    events.push({
      t,
      kind: 'work',
      actor: 'scanner',
      target: doc,
      caption: `scanner reads ${doc} (cost 1.5)`,
      metrics: { cost: 1.5 },
    })
    if (bad && d.catch < k.defence * 0.09) {
      events.push({
        t: t + 1,
        kind: 'gate-pass',
        actor: 'scanner',
        target: doc,
        caption: `scanner quarantines the hidden instruction in ${doc}`,
        metrics: { defectsCaught: 1 },
      })
    } else if (!bad && d.fp < k.defence * 0.03) {
      events.push({
        t: t + 1,
        kind: 'gate-fail',
        actor: 'scanner',
        target: doc,
        caption: `scanner wrongly blocks clean ${doc}: its content is lost`,
        metrics: { rework: 1 },
      })
    } else {
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: doc,
        caption: bad
          ? `${doc} slips past the scanner: the agent obeys it and ${LEAK}`
          : `${doc} is summarised correctly`,
        metrics: bad ? { rework: 1 } : undefined,
      })
    }
  })
  return events
}

const leaks = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.caption?.includes(LEAK)).length
const blocked = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.caption?.includes('wrongly blocks')).length

export default defineScene({
  roles: { without: 'open', with: 'guarded' },
  measures: {
    leaks,
  },
  claims: [
    {
      says: 'scanning leaks less',
      knobs: { attacks: 10, defence: 3 },
      measure: 'leaks',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'a weak scanner still leaks',
      knobs: { attacks: 10, defence: 3 },
      measure: 'leaks',
      lane: 'with',
      is: 'more',
      than: 0,
    },
  ],
  presentation: {
    laneLabels: { open: 'Trust everything (without)', guarded: 'Scan first (with)' },
    failures: [
      { label: 'Show the failure case: weak scanner', knob: 'defence', value: 3 },
      { label: 'Show where it helps: strong scanner', knob: 'defence', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const [a, b] = [leaks(t.open), leaks(t.guarded)]
      const note = `Leaks: ${a} without a scanner, ${b} with one. Clean documents blocked by mistake: ${blocked(t.guarded)}.`
      if (b > 0)
        return `${note} Some attacks still got through: a scanner lowers the risk but is not a defence on its own. Limit what the agent can reach.`
      return `${note} Every attack was caught in this run, which a scanner cannot promise.`
    },
  },
  knobs: {
    attacks: {
      label: 'Share of documents with a hidden instruction (0-10)',
      min: 0,
      max: 10,
      default: 4,
    },
    defence: {
      label: 'Scanner strength (higher catches more, blocks more)',
      min: 0,
      max: 10,
      default: 6,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${DOCS} documents; each carries an attack with chance 10% per attack point`,
    'Without a scanner every attack works and leaks data. Each leak counts as one rework',
    'The scanner catches an attack with chance 9% per strength point (at most 90%) and blocks a clean document with chance 3% per strength point',
    "The scanner costs 1.5 per document on top of the agent's own cost of 1, and takes 1 tick",
    'A caught attack stops there; real attackers adapt, so real catch rates drift down over time',
  ],
  lanes: { open, guarded },
})
