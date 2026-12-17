// Lesson: retrieve once vs let the agent search, read and re-query. Better recall costs steps, and easy questions do not need them.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const QUESTIONS = 6
const HIT = 0.9 // chance one search finds a document that the query can name
const BLIND = 0.1 // chance a one-shot query finds a second-hop document it cannot name yet
const WRONG = 'answer is wrong'
type K = { multiHop: number; maxSteps: number }
// Drawn first, so both lanes get the same questions: how many documents each one needs.
const needs = (rng: Rng, k: K) =>
  Array.from({ length: QUESTIONS }, () => (rng.next() < k.multiHop / 10 ? 2 : 1))

function oneShot(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'pipeline', caption: 'pipeline retrieves once per question' },
  ]
  let t = 0
  needs(rng, k).forEach((n, i) => {
    const q = `question-${i + 1}`
    const ok = rng.next() < HIT && (n === 1 || rng.next() < BLIND)
    events.push(
      {
        t,
        kind: 'work',
        actor: 'pipeline',
        target: q,
        caption: `retrieves once for ${q}`,
        metrics: { cost: 1 },
      },
      {
        t: t + 1,
        kind: 'done',
        actor: 'pipeline',
        target: q,
        caption: ok ? `${q} is correct` : `${q} ${WRONG}`,
        metrics: { quality: ok ? 1 : 0 },
      },
    )
    t += 1
  })
  events.push({ t, kind: 'done', actor: 'pipeline', caption: 'Done: one search per question' })
  return events
}

function agentic(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'agent', caption: `agent may search up to ${k.maxSteps} times` },
  ]
  let t = 0
  needs(rng, k).forEach((n, i) => {
    const q = `question-${i + 1}`
    let found = 0
    let steps = 0
    // It keeps searching until it has what it needs, plus one check that nothing is missing.
    while (steps < k.maxSteps && (found < n || steps === found)) {
      steps++
      if (found < n && rng.next() < HIT) found++
      events.push({
        t,
        kind: 'work',
        actor: 'agent',
        target: q,
        caption: `search ${steps} for ${q}: ${found}/${n} found`,
        metrics: { cost: 1 },
      })
      t += 1
    }
    const ok = found >= n
    events.push({
      t,
      kind: 'done',
      actor: 'agent',
      target: q,
      caption: ok ? `${q} is correct` : `${q} ${WRONG}`,
      metrics: { quality: ok ? 1 : 0 },
    })
  })
  events.push({ t, kind: 'done', actor: 'agent', caption: 'Done: the agent searched as needed' })
  return events
}

export default defineScene({
  roles: { without: 'oneShot', with: 'agentic' },
  claims: [
    {
      says: 'on multi-hop questions the agent answers more correctly',
      knobs: { multiHop: 10, maxSteps: 4 },
      measure: 'quality',
      lane: 'with',
      is: 'more',
      than: 'without',
      eachSeed: true,
    },
    {
      says: 'the agent always costs more searches',
      knobs: { multiHop: 5, maxSteps: 3 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
      eachSeed: true,
    },
    {
      says: 'on simple questions the agent is slower for little gain',
      knobs: { multiHop: 0, maxSteps: 4 },
      measure: 'ticks',
      lane: 'with',
      is: 'more',
      than: 'without',
      eachSeed: true,
    },
    {
      says: 'with one step allowed the agent cannot finish multi-hop questions',
      knobs: { multiHop: 10, maxSteps: 1 },
      measure: 'quality',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { oneShot: 'Retrieve once (without)', agentic: 'Agent searches (with)' },
    failures: [
      { label: 'Show the failure case: simple questions', knob: 'multiHop', value: 0 },
      { label: 'Show where it helps: multi-hop questions', knob: 'multiHop', value: 10 },
    ],
    metrics: ['quality', 'cost', 'ticks'],
    verdict: ({ oneShot: a, agentic: b }) => {
      const note = `Correct: ${a.metrics.quality} one-shot, ${b.metrics.quality} agentic. Searches: ${a.metrics.cost} vs ${b.metrics.cost}.`
      return (b.metrics.quality ?? 0) > (a.metrics.quality ?? 0) + 1
        ? `${note} Re-querying finds what one search cannot, at a higher cost in time.`
        : `${note} The agent adds little here: you pay in searches and latency for no gain.`
    },
  },
  knobs: {
    multiHop: {
      label: 'Share of multi-hop questions (0 = all simple)',
      min: 0,
      max: 10,
      default: 5,
    },
    maxSteps: { label: 'Searches the agent may use per question', min: 1, max: 4, default: 3 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${QUESTIONS} questions; a simple one needs 1 document, a multi-hop one needs 2, and the second is only findable after reading the first`,
    `One search finds a nameable document ${HIT * 100}% of the time; a one-shot query finds a second-hop document only ${BLIND * 100}% of the time`,
    'The agent re-queries after each result until it has what it needs, then makes one extra search to confirm, within its step limit',
    'A search costs 1 unit and 1 tick; a question is correct only if every needed document was found',
    'Retrieval here is plain; hybrid or reranked search is a separate lesson',
  ],
  lanes: { oneShot, agentic },
})
