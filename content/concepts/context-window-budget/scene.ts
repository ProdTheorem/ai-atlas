// Batch lesson: appending until the window overflows vs a budget with a pinned rule and compaction.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const TURNS = 8,
  WINDOW = 20,
  RULE = 2
const IGNORED = 'ignores the rule'
const LOST = 'lost a detail'
type K = { turnSize: number; threshold: number }

function append(_rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'model',
      caption: `the window holds ${WINDOW} units; the rule takes ${RULE}; every turn is appended`,
    },
  ]
  let used = RULE,
    ruleKept = true
  for (let i = 1; i <= TURNS; i++) {
    used += k.turnSize
    if (ruleKept && used > WINDOW) {
      ruleKept = false
      events.push({
        t: i,
        kind: 'work',
        actor: 'model',
        target: `turn-${i}`,
        caption: `window overflows at turn ${i}: the oldest text, including the rule, is dropped`,
        metrics: { rework: 1 },
      })
    }
    events.push({
      t: i,
      kind: 'done',
      actor: 'model',
      target: `turn-${i}`,
      caption: ruleKept ? `turn-${i} answered with the rule in view` : `turn-${i} ${IGNORED}`,
      metrics: ruleKept ? { cost: k.turnSize } : { cost: k.turnSize, rework: 1 },
    })
  }
  return events
}

function budget(rng: Rng, k: K): SimEvent[] {
  const limit = k.threshold * 2
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'model',
      caption: `the rule is pinned; old turns are compacted when usage passes ${limit} of ${WINDOW} units`,
    },
  ]
  const turns: number[] = []
  for (let i = 1; i <= TURNS; i++) {
    turns.push(k.turnSize)
    const used = RULE + turns.reduce((a, b) => a + b, 0)
    if (used > limit && turns.length > 1) {
      const old = turns.slice(0, -1)
      events.push({
        t: i,
        kind: 'merge',
        actor: 'model',
        target: `turn-${i}`,
        caption: `compaction squeezes ${old.length} old turns to a third of their size (cost 1)`,
        metrics: { cost: 1 },
      })
      old.forEach((_, j) => {
        if (rng.next() < 0.12)
          events.push({
            t: i,
            kind: 'gate-fail',
            actor: 'model',
            target: `turn-${j + 1}`,
            caption: `summary ${LOST} from turn ${j + 1}`,
            metrics: { rework: 1 },
          })
      })
      turns.splice(0, old.length, ...old.map((s) => Math.max(0.5, s / 3)))
    }
    events.push({
      t: i,
      kind: 'done',
      actor: 'model',
      target: `turn-${i}`,
      caption: `turn-${i} answered with the rule pinned`,
      metrics: { cost: k.turnSize },
    })
  }
  return events
}

const count = (tl: { events: SimEvent[] }, s: string) =>
  tl.events.filter((e) => e.caption?.includes(s)).length

export default defineScene({
  roles: { without: 'append', with: 'budget' },
  measures: {
    ignored: (tl) => tl.events.filter((e) => e.caption?.includes(IGNORED)).length,
    lost: (tl) => tl.events.filter((e) => e.caption?.includes(LOST)).length,
  },
  claims: [
    {
      says: 'overflow drops the rule without a budget',
      knobs: { turnSize: 5, threshold: 8 },
      measure: 'ignored',
      lane: 'without',
      is: 'more',
      than: 0,
    },
    {
      says: 'the pinned rule is never dropped',
      knobs: { turnSize: 5, threshold: 8 },
      measure: 'ignored',
      lane: 'with',
      is: 'equal',
      than: 0,
    },
    {
      says: 'eager compaction loses details',
      knobs: { turnSize: 3, threshold: 2 },
      measure: 'lost',
      lane: 'with',
      is: 'more',
      than: 0,
    },
  ],
  presentation: {
    laneLabels: { append: 'Append until full (without)', budget: 'Pin and compact (with)' },
    failures: [
      { label: 'Show the failure case: big turns overflow', knob: 'turnSize', value: 5 },
      { label: 'Show the cost of compacting too early', knob: 'threshold', value: 2 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const [a, b] = [count(t.append, IGNORED), count(t.budget, LOST)]
      const note = `Without a budget: ${a} turns answered without the rule. With one: ${b} details lost in summaries.`
      if (a > 0 && b > 0)
        return `${note} The budget kept the rule but paid in details: compaction always loses something.`
      if (a > 0) return `${note} The budget kept the rule in view for every turn.`
      return `${note} The window never filled here, so no budget was needed.`
    },
  },
  knobs: {
    turnSize: { label: 'Size of each turn in units (1-5)', min: 1, max: 5, default: 3 },
    threshold: {
      label: 'Compaction threshold (2-10; usage limit is twice this)',
      min: 2,
      max: 10,
      default: 8,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: a window of ${WINDOW} units, ${TURNS} turns of equal size, a pinned rule of ${RULE} units`,
    'Without a budget the oldest text is truncated first, and the rule is the oldest text',
    'Compaction cuts old turns to a third of their size, costs 1, and loses a detail from each old turn with chance 12%',
    'A compacted turn is compacted again later, with another chance to lose detail',
    'Cost is the units the model reads each turn; no separate price for output',
  ],
  lanes: { append, budget },
})
