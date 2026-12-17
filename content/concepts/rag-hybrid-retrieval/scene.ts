// Batch lesson: embeddings only vs embeddings fused with keyword search.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const QUERIES = 8
const MISS = 'misses the right document'
type K = { idShare: number; keywordWeight: number }
const draws = (rng: Rng, k: K) =>
  Array.from({ length: QUERIES }, () => ({ id: rng.next() < k.idShare / 10, luck: rng.next() }))
const label = (id: boolean, i: number) => `${id ? 'ID query' : 'plain-language query'} q-${i + 1}`

function embeddings(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'embed', caption: 'embedding search ranks documents by meaning' },
  ]
  draws(rng, k).forEach((d, i) => {
    const miss = d.luck >= (d.id ? 0.3 : 0.9)
    events.push({
      t: i,
      kind: 'work',
      actor: 'embed',
      target: `q-${i + 1}`,
      caption: `embedding search runs ${label(d.id, i)}`,
      metrics: { cost: 1 },
    })
    events.push({
      t: i + 1,
      kind: 'done',
      actor: 'embed',
      target: `q-${i + 1}`,
      caption: miss
        ? `q-${i + 1} ${MISS}${d.id ? ': the ID has no meaning to embed' : ''}`
        : `q-${i + 1} finds the right document`,
      metrics: miss ? { rework: 1 } : undefined,
    })
  })
  return events
}

function hybrid(rng: Rng, k: K): SimEvent[] {
  const w = k.keywordWeight / 10
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'hybrid',
      caption: `keyword and embedding results are fused (keyword weight ${k.keywordWeight}/10)`,
    },
  ]
  draws(rng, k).forEach((d, i) => {
    const p = d.id ? 0.3 + 0.6 * w : 0.9 - 0.4 * w
    const miss = d.luck >= p
    events.push({
      t: i,
      kind: 'work',
      actor: 'hybrid',
      target: `q-${i + 1}`,
      caption: `both searches run ${label(d.id, i)} and results are fused`,
      metrics: { cost: 1.6 },
    })
    events.push({
      t: i + 1,
      kind: 'done',
      actor: 'hybrid',
      target: `q-${i + 1}`,
      caption: miss
        ? `q-${i + 1} ${MISS}${d.id ? '' : ': keyword weight drowned the meaning match'}`
        : `q-${i + 1} finds the right document`,
      metrics: miss ? { rework: 1 } : undefined,
    })
  })
  return events
}

const misses = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.caption?.includes(MISS)).length

export default defineScene({
  roles: { without: 'embeddings', with: 'hybrid' },
  claims: [
    {
      says: 'hybrid fixes ID-heavy queries',
      knobs: { idShare: 10, keywordWeight: 6 },
      measure: 'rework',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'too much keyword weight hurts plain queries',
      knobs: { idShare: 0, keywordWeight: 10 },
      measure: 'rework',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { embeddings: 'Embeddings only (without)', hybrid: 'Hybrid (with)' },
    failures: [
      { label: 'Show the failure case: ID-heavy queries', knob: 'idShare', value: 10 },
      { label: 'Show the cost of too much keyword weight', knob: 'keywordWeight', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const [a, b] = [misses(t.embeddings), misses(t.hybrid)]
      const note = `Missed documents: ${a} with embeddings only, ${b} hybrid.`
      if (b > a)
        return `${note} The keyword weight was too high here: paraphrase queries lost more than ID queries gained.`
      if (a - b >= 2) return `${note} Hybrid fixed the identifier misses.`
      return `${note} Little difference: these queries did not need keyword search.`
    },
  },
  knobs: {
    idShare: {
      label: 'Share of queries that are exact IDs or acronyms (0-10)',
      min: 0,
      max: 10,
      default: 4,
    },
    keywordWeight: { label: 'Keyword weight in the fusion (0-10)', min: 0, max: 10, default: 5 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${QUERIES} queries; each is an ID query with chance 10% per idShare point`,
    'Embeddings find the right document for 90% of plain-language queries but only 30% of ID queries',
    'Hybrid finds an ID query with chance 30% + 60% x weight, and a plain query with chance 90% - 40% x weight (weight is 0 to 1)',
    'Cost per query is 1 for embeddings and 1.6 for the two searches plus fusion',
    'One right document exists per query; no re-ranking step',
  ],
  lanes: { embeddings, hybrid },
})
