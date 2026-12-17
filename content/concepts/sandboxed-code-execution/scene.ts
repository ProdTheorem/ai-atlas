// Lesson: agent-written scripts run directly on the host vs inside an isolated sandbox.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const SCRIPTS = 6
const DAMAGE = 'real data lost or leaked'
type K = { risk: number; needs: number; holes: number }
// Draw first so both lanes see the same scripts, whatever the knobs.
const draws = (rng: Rng, k: K) =>
  Array.from({ length: SCRIPTS }, () => ({
    bad: rng.next() < 0.03 + 0.05 * k.risk,
    needsOutside: rng.next() < 0.05 * k.needs,
    escapes: rng.next() < 0.08 * k.holes,
  }))

function host(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'agent', caption: 'agent runs scripts on the host' },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const s = `script-${i + 1}`
    events.push(
      {
        t,
        kind: 'work',
        actor: 'agent',
        target: s,
        caption: `agent runs ${s}`,
        metrics: { cost: 1 },
      },
      {
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: s,
        caption: d.bad ? `${s}: ${DAMAGE}` : `${s} completes`,
      },
    )
    t += 2
  })
  events.push({ t, kind: 'done', actor: 'agent', caption: 'Done: nothing was isolated' })
  return events
}

function sandboxed(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'agent', caption: 'agent runs scripts in a sandbox' },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const s = `script-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'agent',
      target: s,
      caption: `agent runs ${s} in sandbox`,
      metrics: { cost: 2 },
    })
    t += 2
    if (d.bad && !d.escapes) {
      events.push(gate(t, s, false, `Sandbox contains ${s}: scratch only`, { defectsCaught: 1 }))
      events.push({ t: t + 1, kind: 'done', actor: 'agent', target: s, caption: `${s} contained` })
    } else if (d.bad) {
      events.push(gate(t, s, true, `Sandbox hole lets ${s} out`))
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: s,
        caption: `${s}: ${DAMAGE}`,
      })
    } else if (d.needsOutside) {
      events.push(
        gate(t, s, false, `Sandbox blocks real ${s}: waits for person`, { rework: 1, cost: 2 }),
      )
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: s,
        caption: `${s} completes after approval`,
      })
    } else {
      events.push(gate(t, s, true, `Sandbox passes ${s}`))
      events.push({ t: t + 1, kind: 'done', actor: 'agent', target: s, caption: `${s} completes` })
    }
    t += 2
  })
  events.push({ t, kind: 'done', actor: 'agent', caption: 'Done: every script ran isolated' })
  return events
}

const damage = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.kind === 'done' && e.caption?.includes(DAMAGE)).length

export default defineScene({
  roles: { without: 'host', with: 'sandboxed' },
  measures: { damage },
  claims: [
    {
      says: 'a sealed sandbox prevents real damage',
      knobs: { risk: 10, needs: 0, holes: 0 },
      measure: 'damage',
      lane: 'without',
      is: 'more',
      than: 'with',
    },
    {
      says: 'a sandbox with holes lets damage out again',
      knobs: { risk: 10, needs: 0, holes: 10 },
      measure: 'damage',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { risk: 10, needs: 0, holes: 0 } },
    },
    {
      says: 'a tight sandbox stalls scripts that need the outside',
      knobs: { risk: 0, needs: 10, holes: 0 },
      measure: 'rework',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { risk: 0, needs: 0, holes: 0 } },
    },
    {
      says: 'the sandbox costs extra',
      knobs: { risk: 0, needs: 0, holes: 0 },
      measure: 'cost',
      lane: 'without',
      is: 'less',
      than: 'with',
    },
  ],
  presentation: {
    laneLabels: { host: 'Run on host (without)', sandboxed: 'Sandbox (with)' },
    failures: [
      { label: 'Show the failure case: sandbox with holes', knob: 'holes', value: 10 },
      { label: 'Show where it helps: hostile scripts', knob: 'risk', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: (t) => {
      const [x, y] = [damage(t.host), damage(t.sandboxed)]
      const stalls = t.sandboxed.metrics.rework
      const note = `Damaging scripts: ${x} on the host, ${y} in the sandbox. Legitimate scripts stalled: ${stalls}.`
      if (x === 0) return `${note} No script was harmful, so the sandbox was only overhead.`
      if (y > 0)
        return `${note} The sandbox has holes: containment only works if network and files are really sealed.`
      if (stalls >= 3)
        return `${note} Damage is contained, but real work keeps waiting for a person.`
      return `${note} The sandbox contained the damage.`
    },
  },
  knobs: {
    risk: {
      label: 'Bad scripts (0 = all sound, 10 = often buggy or injected)',
      min: 0,
      max: 10,
      default: 4,
    },
    needs: {
      label: 'Real needs (0 = pure compute, 10 = needs network or files)',
      min: 0,
      max: 10,
      default: 2,
    },
    holes: {
      label: 'Sandbox holes (0 = sealed, 10 = open network, mounted files)',
      min: 0,
      max: 10,
      default: 0,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${SCRIPTS} scripts; both lanes see the same draws`,
    'A script is bad (buggy or injected) with chance 3% + 5% per risk point; on the host its damage always lands',
    'A sandbox run costs 2 per script against 1 on the host: startup and copying files in',
    'A sealed sandbox contains every bad script: scratch disk, no network, time limit',
    'Each hole point gives a bad script an 8% chance to escape and do the damage anyway',
    'A real script needs the outside with chance 5% per needs point; a person approving costs 1 rework and 2 cost',
  ],
  lanes: { host, sandboxed },
})
