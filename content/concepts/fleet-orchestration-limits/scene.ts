// Lesson: one agent vs a fleet of parallel agents, with one human reviewer. The reviewer is the bottleneck.
import { defineScene, type SimEvent, type Timeline } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const OUTPUTS = 6
const WRITE = 3
const DEFECT_RATE = 0.3
const BACKLOG = 4 // a reviewer who has been waited on this long skims instead
const SKIM_CATCH = 0.3
const SHIPPED = 'ships with a defect'
// Defects are drawn first, so both lanes see the same defects whatever the knobs.
const defectsOf = (rng: Rng) => Array.from({ length: OUTPUTS }, () => rng.next() < DEFECT_RATE)

// One human reviewer takes outputs in arrival order.
function review(
  events: SimEvent[],
  rng: Rng,
  arrivals: number[],
  bad: boolean[],
  reviewTime: number,
) {
  let free = 0
  let end = 0
  arrivals.forEach((arrive, i) => {
    const out = `output-${i + 1}`
    const start = Math.max(free, arrive)
    const skim = start - arrive > BACKLOG
    const ticks = skim ? 1 : reviewTime
    const caught = bad[i] && (!skim || rng.next() < SKIM_CATCH)
    if (start > arrive) {
      events.push({
        t: arrive,
        kind: 'wait',
        actor: 'reviewer',
        target: out,
        caption: `${out} queues for the reviewer`,
      })
    }
    events.push({
      t: start,
      kind: 'work',
      actor: 'reviewer',
      target: out,
      caption: skim ? `reviewer skims ${out}: backlog` : `reviewer checks ${out} fully`,
      metrics: { cost: ticks, defectsCaught: caught ? 1 : 0, rework: caught ? 1 : 0 },
    })
    free = start + ticks
    end = free
    events.push({
      t: free,
      kind: 'done',
      actor: 'reviewer',
      target: out,
      caption: bad[i] && !caught ? `${out} ${SHIPPED}` : `${out} ships, and it is fine`,
    })
  })
  events.push({
    t: end,
    kind: 'done',
    actor: 'reviewer',
    caption: events.some((e) => e.caption?.startsWith('reviewer skims'))
      ? 'Done: some outputs only skimmed'
      : 'Done: every output was reviewed',
  })
}

function fleet(rng: Rng, agents: number, reviewTime: number): SimEvent[] {
  const bad = defectsOf(rng)
  const names = Array.from({ length: agents }, (_, i) => `agent-${i + 1}`)
  const events: SimEvent[] = names.map((a) => ({
    t: 0,
    kind: 'spawn',
    actor: a,
    caption: `${a} joins the fleet`,
    metrics: { cost: 1 },
  }))
  events.push({ t: 0, kind: 'spawn', actor: 'reviewer', caption: 'one human reviewer checks all' })
  const arrivals = bad.map((_, i) => (Math.floor(i / agents) + 1) * WRITE)
  bad.forEach((_, i) => {
    events.push({
      t: Math.floor(i / agents) * WRITE,
      kind: 'work',
      actor: names[i % agents],
      target: `output-${i + 1}`,
      caption: `${names[i % agents]} writes output-${i + 1}`,
      metrics: { cost: WRITE },
    })
  })
  review(events, rng, arrivals, bad, reviewTime)
  return events
}

const single = (rng: Rng, k: { reviewTime: number }) => fleet(rng, 1, k.reviewTime)
const parallel = (rng: Rng, k: { agents: number; reviewTime: number }) =>
  fleet(rng, k.agents, k.reviewTime)

const escaped = (tl: Timeline) => tl.events.filter((e) => e.caption?.endsWith(SHIPPED)).length

export default defineScene({
  roles: { without: 'single', with: 'fleet' },
  measures: { escaped },
  claims: [
    {
      says: 'a fleet finishes sooner when the reviewer keeps up',
      knobs: { agents: 4, reviewTime: 1 },
      measure: 'ticks',
      lane: 'with',
      is: 'less',
      than: 'without',
      eachSeed: true,
    },
    {
      says: 'a fleet costs more to run',
      knobs: { agents: 4, reviewTime: 1 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'a swamped reviewer lets more defects ship',
      knobs: { agents: 6, reviewTime: 3 },
      measure: 'escaped',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'a swamped reviewer catches fewer defects',
      knobs: { agents: 6, reviewTime: 3 },
      measure: 'defectsCaught',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { single: 'One agent (without)', fleet: 'Fleet of agents (with)' },
    failures: [
      { label: 'Show the failure case: incomplete verification', knob: 'agents', value: 6 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: ({ single: a, fleet: b }) => {
      const [x, y] = [escaped(a), escaped(b)]
      const note = `Defects shipped: ${x} with one agent, ${y} with the fleet.`
      if (y > x)
        return `${note} Verification is incomplete: the reviewer cannot keep up, so unchecked work ships.`
      return b.metrics.ticks < a.metrics.ticks
        ? `${note} The fleet is faster and the reviewer keeps up.`
        : `${note} The fleet is no faster here: you pay for agents without gain.`
    },
  },
  knobs: {
    agents: { label: 'Parallel agents in the fleet', min: 2, max: 6, default: 3 },
    reviewTime: {
      label: 'Ticks the reviewer needs per output',
      min: 1,
      max: 3,
      default: 2,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${OUTPUTS} outputs, each ${WRITE} ticks to write, each with a ${DEFECT_RATE * 100}% chance of a defect`,
    'One human reviewer checks outputs one at a time, in the order they arrive',
    `A full review always finds a defect; after waiting over ${BACKLOG} ticks the reviewer skims (1 tick) and finds only ${SKIM_CATCH * 100}%`,
    'Each extra agent costs 1 unit to start; review costs 1 unit per tick',
    'A caught defect counts as one rework; unchecked defects ship',
  ],
  lanes: { single, fleet: parallel },
})
