// Lesson: an always-on personal agent with standing full access vs one with scoped permissions, approvals and an audit log.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const ERRANDS = 6
const DAMAGE = 'damage runs'
type K = { risk: number; approvals: number }
// Draw first so both lanes see the same errands. `viaScope`: the hijacked action looks like an allowed one.
const draws = (rng: Rng, k: K) =>
  Array.from({ length: ERRANDS }, () => ({
    hijacked: rng.next() < 0.03 + 0.05 * k.risk,
    sensitive: rng.next() < 0.05 * k.approvals,
    viaScope: rng.next() < 0.25,
  }))

function open(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'agent', caption: 'agent holds every key' },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const e = `errand-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'agent',
      target: e,
      caption: `agent runs ${e}`,
      metrics: { cost: 1 },
    })
    events.push({
      t: t + 1,
      kind: 'done',
      actor: 'agent',
      target: e,
      caption: d.hijacked ? `${e}: hijacked, ${DAMAGE}` : `${e} completes`,
    })
    t += 2
  })
  events.push({ t, kind: 'done', actor: 'agent', caption: 'Done: no scope, no record' })
  return events
}

function scoped(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'agent', caption: 'agent gets scoped access' },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const e = `errand-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'agent',
      target: e,
      caption: `agent runs ${e}`,
      metrics: { cost: 1 },
    })
    t += 1
    if (d.hijacked && !d.viaScope) {
      events.push(gate(t, e, false, `Scope blocks ${e}: not permitted`, { defectsCaught: 1 }))
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: e,
        caption: `${e} stopped, logged`,
      })
    } else if (d.hijacked) {
      events.push(gate(t, e, true, `Scope passes ${e}: allowed action`))
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: e,
        caption: `${e}: hijacked, ${DAMAGE}`,
      })
    } else if (d.sensitive) {
      events.push(gate(t, e, false, `Approval needed: ${e} waits for you`, { rework: 1, cost: 2 }))
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: e,
        caption: `${e} done after approval`,
      })
    } else {
      events.push(gate(t, e, true, `Scope passes ${e}`))
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: e,
        caption: `${e} done, logged`,
      })
    }
    t += 2
  })
  events.push({
    t,
    kind: 'done',
    actor: 'agent',
    caption: 'Done: every action is in the audit log',
  })
  return events
}

const damage = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.kind === 'done' && e.caption?.includes(DAMAGE)).length

export default defineScene({
  roles: { without: 'open', with: 'scoped' },
  measures: {
    damage,
    gateFails: (tl) => tl.events.filter((e) => e.kind === 'gate-fail').length,
  },
  claims: [
    {
      says: 'scoped access with approvals blocks damaging actions',
      knobs: { risk: 10, approvals: 0 },
      measure: 'damage',
      lane: 'without',
      is: 'more',
      than: 'with',
    },
    {
      says: 'asking for approval too often stalls the agent on you',
      knobs: { risk: 0, approvals: 10 },
      measure: 'rework',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { risk: 0, approvals: 0 } },
    },
    {
      says: 'blocked actions fail at the gate',
      knobs: { risk: 10, approvals: 5 },
      measure: 'gateFails',
      lane: 'with',
      is: 'more',
      than: 0,
    },
  ],
  presentation: {
    laneLabels: {
      open: 'Standing full access (without)',
      scoped: 'Scoped + approvals + audit (with)',
    },
    failures: [
      { label: 'Show the failure case: approval fatigue', knob: 'approvals', value: 10 },
      { label: 'Show where it helps: hostile messages', knob: 'risk', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: (t) => {
      const [x, y] = [damage(t.open), damage(t.scoped)]
      const asks = t.scoped.metrics.rework
      const note = `Damaging actions: ${x} with full access, ${y} with scoped access. Approval requests: ${asks}.`
      if (x === 0) return `${note} No message was hostile, so the guardrails were only overhead.`
      if (asks >= 3)
        return `${note} Too many approvals: you will start tapping yes without reading, which is no protection.`
      if (y > 0)
        return `${note} Some harm used an allowed action: scope shrinks the risk, and the audit log only helps you find out after.`
      return `${note} Scope and approvals stopped the damage.`
    },
  },
  knobs: {
    risk: {
      label: 'Hostile messages (0 = trusted senders, 10 = often hijacked)',
      min: 0,
      max: 10,
      default: 4,
    },
    approvals: {
      label: 'Sensitive errands (0 = read-only, 10 = often send, pay or delete)',
      min: 0,
      max: 10,
      default: 2,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${ERRANDS} errands; both lanes see the same draws`,
    'An errand is hijacked with chance 3% + 5% per risk point; with full access the damage always runs',
    'A quarter of hijacked errands look like an allowed action, so they still get through',
    'A legitimate errand is sensitive with chance 5% per approvals point; waiting for you costs 1 rework and 2 cost',
    'Damage is counted, never repaired; the audit log records actions but does not undo them',
  ],
  lanes: { open, scoped },
})
