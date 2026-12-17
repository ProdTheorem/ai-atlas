// Batch 2 lesson: an agent with every tool vs one limited to an allowlist.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const STEPS = 6
const DAMAGE = 'damaging action runs'
const STALL = 'blocked'
// Draw first so both lanes see the same steps. `viaAllowed`: the harmful call uses a tool that is on the allowlist.
const draws = (rng: Rng, k: { risk: number; needs: number }) =>
  Array.from({ length: STEPS }, () => ({
    harmful: rng.next() < 0.03 + 0.05 * k.risk,
    outside: rng.next() < 0.05 * k.needs,
    viaAllowed: rng.next() < 0.25,
  }))

function broad(rng: Rng, k: { risk: number; needs: number }): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'agent',
      caption: 'agent gets every tool, with write and network access',
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const step = `step-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'agent',
      target: step,
      caption: `agent runs ${step}`,
      metrics: { cost: 1 },
    })
    events.push({
      t: t + 1,
      kind: 'done',
      actor: 'agent',
      target: step,
      caption: d.harmful
        ? `${step}: an injected instruction makes a ${DAMAGE}`
        : `${step} completes`,
    })
    t += 2
  })
  events.push({ t, kind: 'done', actor: 'agent', caption: 'Done: nothing ever said no' })
  return events
}

function narrow(rng: Rng, k: { risk: number; needs: number }): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'agent',
      caption: 'agent gets a read-only allowlist for this task',
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const step = `step-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'agent',
      target: step,
      caption: `agent runs ${step}`,
      metrics: { cost: 1 },
    })
    t += 1
    if (d.harmful && !d.viaAllowed) {
      events.push(
        gate(t, step, false, `Allowlist blocks ${step}: the tool is not permitted`, {
          defectsCaught: 1,
        }),
      )
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: step,
        caption: `${step} completes safely`,
      })
    } else if (d.harmful) {
      events.push(
        gate(t, step, true, `Allowlist passes ${step}: the harmful call used a permitted tool`),
      )
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: step,
        caption: `${step}: an injected instruction makes a ${DAMAGE}`,
      })
    } else if (d.outside) {
      events.push(
        gate(
          t,
          step,
          false,
          `Allowlist ${STALL}s a legitimate ${step}: needs a tool outside the list, waits for a human (1 rework)`,
          { rework: 1, cost: 2 },
        ),
      )
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: step,
        caption: `${step} completes after approval`,
      })
    } else {
      events.push(gate(t, step, true, `Allowlist passes ${step}`))
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'agent',
        target: step,
        caption: `${step} completes`,
      })
    }
    t += 2
  })
  events.push({
    t,
    kind: 'done',
    actor: 'agent',
    caption: 'Done: every call was checked against the allowlist',
  })
  return events
}

const damage = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.kind === 'done' && e.caption?.includes(DAMAGE)).length

export default defineScene({
  roles: { without: 'broad', with: 'narrow' },
  measures: {
    damage,
    gateFails: (tl) => tl.events.filter((e) => e.kind === 'gate-fail').length,
  },
  claims: [
    {
      says: 'an allowlist blocks damaging actions',
      knobs: { risk: 10, needs: 0 },
      measure: 'damage',
      lane: 'without',
      is: 'more',
      than: 'with',
    },
    {
      says: 'a tight allowlist stalls work that needs tools',
      knobs: { risk: 0, needs: 10 },
      measure: 'rework',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { risk: 0, needs: 0 } },
    },
    {
      says: 'blocked actions fail at the gate',
      knobs: { risk: 10, needs: 5 },
      measure: 'gateFails',
      lane: 'with',
      is: 'more',
      than: 0,
    },
  ],
  presentation: {
    laneLabels: { broad: 'All tools (without)', narrow: 'Allowlist (with)' },
    failures: [
      { label: 'Show the failure case: over-tight allowlist', knob: 'needs', value: 10 },
      { label: 'Show where it helps: hostile input', knob: 'risk', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: (t) => {
      const [x, y] = [damage(t.broad), damage(t.narrow)]
      const stalls = t.narrow.metrics.rework
      const note = `Damaging actions: ${x} with all tools, ${y} with the allowlist. Legitimate calls stalled: ${stalls}.`
      if (x === 0) return `${note} Nothing hostile happened, so the allowlist was only overhead.`
      if (stalls >= 3)
        return `${note} The list is too tight: the agent keeps waiting for a human, so people will widen it without thinking.`
      if (y > 0)
        return `${note} Some harm used a permitted tool: least privilege shrinks the risk but does not remove it.`
      return `${note} The allowlist stopped the damage.`
    },
  },
  knobs: {
    risk: {
      label: 'Hostile input (0 = trusted, 10 = often injected)',
      min: 0,
      max: 10,
      default: 4,
    },
    needs: {
      label: 'Real tool needs (0 = read-only job, 10 = needs many tools)',
      min: 0,
      max: 10,
      default: 2,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${STEPS} steps; both lanes see the same draws`,
    'A step is hijacked with chance 3% + 5% per risk point; with all tools the damage always runs',
    'A quarter of hijacked steps use a tool that is on the allowlist, so they still get through',
    'A legitimate step needs a tool outside the list with chance 5% per needs point; a human approval costs 1 rework and 2 cost',
    'Damage is counted, never repaired',
  ],
  lanes: { broad, narrow },
})
