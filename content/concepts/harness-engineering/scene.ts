// Batch lesson: correcting an agent in chat each time vs fixing each mistake kind in the harness.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const SESSIONS = 6,
  PER = 3
type K = { kinds: number; fixPower: number }
const draws = (rng: Rng, k: K) =>
  Array.from({ length: SESSIONS * PER }, () => ({
    kind: 1 + Math.floor(rng.next() * k.kinds),
    holds: rng.next() < k.fixPower / 10,
  }))

function run(rng: Rng, k: K, harness: boolean): SimEvent[] {
  const actor = 'agent',
    seen = new Set<number>(),
    fixed = new Set<number>()
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor,
      caption: harness ? 'fix each mistake kind once' : 'correct in chat each time',
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const target = `session-${Math.floor(i / PER) + 1}`,
      name = `mistake ${d.kind}`
    t += 1
    if (harness && fixed.has(d.kind)) {
      events.push({ t, kind: 'work', actor, target, caption: `${name} blocked by check` })
      return
    }
    events.push({
      t,
      kind: 'gate-fail',
      actor,
      target,
      caption: `${name}${seen.has(d.kind) ? ' again' : ''}`,
      metrics: { cost: 1, rework: 1 },
    })
    seen.add(d.kind)
    if (harness) {
      t += 0.5
      if (d.holds) fixed.add(d.kind)
      events.push({
        t,
        kind: 'work',
        actor,
        target,
        caption: d.holds ? `${name}: rule and check added` : `${name}: vague note added`,
        metrics: { cost: 1 },
      })
    }
  })
  return events
}

export default defineScene({
  roles: { without: 'chat', with: 'harness' },
  claims: [
    {
      says: 'fixing kinds once means fewer mistakes',
      knobs: { kinds: 2, fixPower: 10 },
      measure: 'rework',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'vague fixes cost more than they save',
      knobs: { kinds: 6, fixPower: 0 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { chat: 'Correct in chat (without)', harness: 'Fix in the harness (with)' },
    failures: [
      { label: 'Show the failure case: vague fixes', knob: 'fixPower', value: 0 },
      { label: 'Show where it helps: few kinds repeat', knob: 'kinds', value: 2 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const [a, b] = [t.chat.metrics.rework, t.harness.metrics.rework]
      const note = `Mistakes: ${a} in chat, ${b} with the harness. Total effort: ${t.chat.metrics.cost} vs ${t.harness.metrics.cost}.`
      if (t.harness.metrics.cost > t.chat.metrics.cost)
        return `${note} The fixes were too vague to hold, so the harness cost more.`
      if (b < a) return `${note} Each kind was fixed once, so repeats stopped.`
      return `${note} Few mistakes repeated, so the harness changed little.`
    },
  },
  knobs: {
    kinds: { label: 'Different kinds of mistake (1-6)', min: 1, max: 6, default: 3 },
    fixPower: { label: 'How often a fix really holds (0-10)', min: 0, max: 10, default: 9 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${SESSIONS} sessions, ${PER} mistakes each, each of a random kind`,
    'Both lanes see the same mistakes; fixing a kind in chat does not carry to the next session',
    'A real fix (rule plus check) blocks that kind for good; a vague note blocks nothing',
    'Writing a fix costs 1 effort; every mistake costs 1 effort and counts as rework',
  ],
  lanes: { chat: (rng, k) => run(rng, k, false), harness: (rng, k) => run(rng, k, true) },
})
