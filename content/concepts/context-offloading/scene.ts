// Batch 1 lesson: tool output kept in the context window vs stored outside and retrieved by slice.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'

const STEPS = 5
const WINDOW = 24
const SLICE = 2 // size of a retrieved slice

function inContext(_rng: unknown, k: { size: number }): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'agent',
      caption: 'agent keeps every tool output in its context window',
    },
  ]
  let ctx = 0
  for (let i = 0; i < STEPS; i++) {
    const call = `tool-call-${i + 1}`,
      t = i * 2
    ctx += k.size
    const overflow = ctx > WINDOW
    if (overflow) ctx = WINDOW
    events.push(
      {
        t,
        kind: 'assign',
        actor: 'agent',
        target: call,
        caption: `agent calls ${call}, output is ${k.size} units`,
      },
      {
        t,
        kind: 'work',
        actor: 'agent',
        target: call,
        caption: overflow
          ? `context full (${WINDOW}/${WINDOW}): oldest content dropped, agent forgets earlier work (+1 rework)`
          : `output goes into context (${ctx}/${WINDOW}); agent re-reads all of it`,
        metrics: { cost: ctx + (overflow ? 2 : 0), rework: overflow ? 1 : 0 },
      },
      { t: t + 1, kind: 'done', actor: 'agent', target: call, caption: `${call} handled` },
    )
  }
  events.push({
    t: STEPS * 2,
    kind: 'done',
    actor: 'agent',
    caption: 'Done: everything was kept in context',
  })
  return events
}

function offloaded(rng: { next(): number }, k: { size: number; precision: number }): SimEvent[] {
  const hit = Math.min(0.95, 0.1 + 0.09 * k.precision)
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'agent',
      caption: 'agent stores tool output outside the window and retrieves slices',
    },
  ]
  let t = 0
  for (let i = 0; i < STEPS; i++) {
    const call = `tool-call-${i + 1}`
    const found = rng.next() < hit
    events.push(
      {
        t,
        kind: 'assign',
        actor: 'agent',
        target: call,
        caption: `agent calls ${call}, output is ${k.size} units`,
      },
      {
        t,
        kind: 'work',
        actor: 'agent',
        target: call,
        caption: 'output is indexed outside the window (1 cost)',
        metrics: { cost: 1 },
      },
      {
        t: t + 1,
        kind: 'work',
        actor: 'agent',
        target: call,
        caption: found
          ? `retrieves a ${SLICE}-unit slice with the key line (${1 + SLICE} cost)`
          : `retrieval misses the key line: agent acts on incomplete data (+1 rework)`,
        metrics: { cost: 1 + SLICE + (found ? 0 : 2), rework: found ? 0 : 1 },
      },
      {
        t: t + (found ? 2 : 3),
        kind: 'done',
        actor: 'agent',
        target: call,
        caption: found
          ? `${call} handled with the right input`
          : `${call} handled with the wrong input`,
      },
    )
    t += found ? 2 : 3
  }
  events.push({
    t,
    kind: 'done',
    actor: 'agent',
    caption: 'Done: outputs were kept outside the window',
  })
  return events
}

export default defineScene({
  roles: { without: 'inContext', with: 'offloaded' },
  claims: [
    {
      says: 'a big context overflows without offloading',
      knobs: { size: 10 },
      measure: 'rework',
      lane: 'without',
      is: 'more',
      than: 0,
      eachSeed: true,
    },
    {
      says: 'offloading is cheaper for big contexts',
      knobs: { size: 10 },
      measure: 'cost',
      lane: 'with',
      is: 'less',
      than: 'without',
      eachSeed: true,
    },
    {
      says: 'missed retrievals cost rework when precision is low',
      knobs: { size: 2, precision: 0 },
      measure: 'rework',
      lane: 'with',
      is: 'more',
      than: 'without',
      by: 15,
    },
  ],
  presentation: {
    laneLabels: { inContext: 'All in context (without)', offloaded: 'Offloaded (with)' },
    failures: [
      { label: 'Show where it helps: huge outputs', knob: 'size', value: 10 },
      { label: 'Show the failure case: retrieval misses', knob: 'precision', value: 0 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: ({ inContext: a, offloaded: b }) =>
      b.metrics.rework >= 3 && b.metrics.rework > a.metrics.rework
        ? `Offloading misses the key line ${b.metrics.rework} times: cheaper context, wrong inputs. Retrieval quality is the whole game.`
        : a.metrics.rework > 0
          ? 'Without offloading the window overflows and the agent forgets earlier work. Offloading is cheaper and avoids it.'
          : `Offloading is cheaper here (${b.metrics.cost} vs ${a.metrics.cost}) and nothing overflowed.`,
  },
  knobs: {
    size: { label: 'Tool output size (units per call)', min: 1, max: 10, default: 4 },
    precision: {
      label: 'Retrieval precision (0 = misses, 10 = finds it)',
      min: 0,
      max: 10,
      default: 8,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${STEPS} tool calls, a ${WINDOW}-unit window, cost = units the agent reads`,
    'Without offloading the agent re-reads the whole context every step; when it overflows the oldest content is lost',
    `With offloading each output costs 1 to index and ${1 + SLICE} to retrieve a ${SLICE}-unit slice`,
    'Chance a retrieval finds the key line = 10% + 9% per precision point (max 95%); a miss costs a re-query and 1 rework',
    'Output size is the same for every call and every line is equally likely to matter',
  ],
  lanes: { inContext, offloaded },
})
