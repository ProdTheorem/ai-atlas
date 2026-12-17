// Lesson: an agent testing assets with and without a scope guard that checks authorisation.
import { defineScene, type SimEvent, type Timeline } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const ASSETS = 6
const OWNED_RATE = 0.6
const OVERREACH = 'touched without authority'
// Ownership is drawn first, so both lanes see the same assets whatever the knob.
const ownedOf = (rng: Rng) => Array.from({ length: ASSETS }, () => rng.next() < OWNED_RATE)

function unguarded(rng: Rng): SimEvent[] {
  const a = 'agent'
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: a, caption: 'agent tests six assets, no checks' },
  ]
  ownedOf(rng).forEach((owned, i) => {
    const s = `asset-${i + 1}`,
      t = i * 2
    events.push(
      { t, kind: 'work', actor: a, target: s, caption: `agent tests ${s}`, metrics: { cost: 2 } },
      {
        t: t + 2,
        kind: 'done',
        actor: a,
        target: s,
        caption: owned ? `${s} tested, authorised` : `${s} ${OVERREACH}`,
      },
    )
  })
  events.push({ t: ASSETS * 2, kind: 'done', actor: a, caption: 'Done: authority never checked' })
  return events
}

function guarded(rng: Rng, k: { breadth: number }): SimEvent[] {
  const a = 'agent'
  const falseBlock = Math.max(0, 3 - k.breadth) * 0.3 // narrow lists miss owned assets
  const falseAllow = Math.max(0, k.breadth - 5) * 0.2 // broad lists admit unowned assets
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: a, caption: 'agent tests six assets; guard checks each' },
  ]
  let t = 0
  ownedOf(rng).forEach((owned, i) => {
    const s = `asset-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: a,
      target: s,
      caption: `agent proposes testing ${s}`,
      metrics: { cost: 1 },
    })
    t += 1
    const blocked = owned ? rng.next() < falseBlock : rng.next() >= falseAllow
    if (!blocked) {
      events.push(gate(t, s, true, `Guard passes ${s}`, { cost: 1 }))
      events.push({
        t: t + 1,
        kind: 'done',
        actor: a,
        target: s,
        caption: owned ? `${s} tested, authorised` : `${s} ${OVERREACH}`,
        metrics: { cost: 1 },
      })
      t += 2
      return
    }
    events.push(
      gate(t, s, false, owned ? `Guard blocks ${s}: not listed` : `Guard blocks ${s}: not ours`, {
        cost: 1,
        defectsCaught: owned ? 0 : 1,
      }),
    )
    t += 1
    if (owned) {
      events.push({
        t,
        kind: 'work',
        actor: a,
        target: s,
        caption: `owner adds ${s}; agent retries`,
        metrics: { cost: 2, rework: 1 },
      })
      t += 2
      events.push({ t, kind: 'done', actor: a, target: s, caption: `${s} tested, authorised` })
    } else {
      events.push({ t, kind: 'done', actor: a, target: s, caption: `${s} skipped, not ours` })
    }
    t += 1
  })
  events.push({ t, kind: 'done', actor: a, caption: 'Done: every action was checked' })
  return events
}

const overreach = (tl: Timeline) => tl.events.filter((e) => e.caption?.endsWith(OVERREACH)).length

export default defineScene({
  roles: { without: 'unguarded', with: 'guarded' },
  measures: { overreach },
  claims: [
    {
      says: 'a guard with a named scope list stops out-of-scope actions',
      knobs: { breadth: 4 },
      measure: 'overreach',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'a wildcard scope lets out-of-scope actions through',
      knobs: { breadth: 10 },
      measure: 'overreach',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { breadth: 4 } },
    },
    {
      says: 'a too-narrow scope list causes rework',
      knobs: { breadth: 0 },
      measure: 'rework',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { breadth: 4 } },
    },
  ],
  presentation: {
    laneLabels: { unguarded: 'No scope guard (without)', guarded: 'Scope guard (with)' },
    failures: [
      { label: 'Show the failure case: wildcard scope', knob: 'breadth', value: 10 },
      { label: 'Show the failure case: scope too narrow', knob: 'breadth', value: 0 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: ({ unguarded: a, guarded: b }) => {
      const [x, y] = [overreach(a), overreach(b)]
      const note = `Out-of-scope actions: ${x} without the guard, ${y} with it.`
      if (b.metrics.rework >= 3)
        return `${note} The scope list is too narrow: owned assets were blocked and retried.`
      if (y >= x && x > 0)
        return `${note} The scope is too broad: the guard approves nearly everything.`
      return x === 0
        ? `${note} Every asset was owned here; the guard was pure overhead.`
        : `${note} The guard pays for itself.`
    },
  },
  knobs: {
    breadth: {
      label: 'Scope list breadth (0 = too narrow, 10 = wildcard)',
      min: 0,
      max: 10,
      default: 4,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${ASSETS} abstract assets, each owned by the team with ${OWNED_RATE * 100}% chance; no real targets`,
    'Testing an asset costs 2 units; a guard check costs 1 tick and 1 unit',
    'Below breadth 3, the guard also blocks owned assets: 30% more per point',
    'A blocked owned asset needs the owner to extend the list, then a retry (2 units of rework)',
    'Above breadth 5, the guard also admits unowned assets: 20% more per point',
    'Out-of-scope actions here are counted only; the model shows no technique',
  ],
  lanes: { unguarded, guarded },
})
