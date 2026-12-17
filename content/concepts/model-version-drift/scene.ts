// Lesson: a pinned model version gated by an eval run vs a floating "latest" alias.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const WEEKS = 6
const LEAK = 'ships a regression'
// Draw first so both lanes see the same weeks and the same breaking updates.
const breaksOf = (rng: Rng, driftRate: number) =>
  Array.from({ length: WEEKS }, () => rng.next() < 0.05 * driftRate + 0.05)

function floating(rng: Rng, k: { driftRate: number }): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'app', caption: 'app calls the floating "latest" alias' },
  ]
  breaksOf(rng, k.driftRate).forEach((bad, i) => {
    const week = `week-${i + 1}`,
      t = i * 3
    events.push({
      t,
      kind: 'work',
      actor: 'app',
      target: week,
      caption: `${week}: provider updates silently`,
      metrics: { cost: 1 },
    })
    if (bad) {
      events.push(
        {
          t: t + 1,
          kind: 'done',
          actor: 'app',
          target: week,
          caption: `${week} update ${LEAK}`,
        },
        {
          t: t + 2,
          kind: 'work',
          actor: 'app',
          target: week,
          caption: 'Users report it; team hotfixes (1 rework)',
          metrics: { cost: 3, rework: 1 },
        },
      )
    } else {
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'app',
        target: week,
        caption: `${week} output unchanged, looks good`,
      })
    }
  })
  events.push({ t: WEEKS * 3, kind: 'done', actor: 'app', caption: 'Done: every update went live' })
  return events
}

function pinned(rng: Rng, k: { driftRate: number; suiteSize: number }): SimEvent[] {
  const catchRate = Math.min(0.95, 0.1 * k.suiteSize) // chance the suite has a case that breaks
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'app', caption: 'app pins one model version' },
  ]
  let t = 0
  breaksOf(rng, k.driftRate).forEach((bad, i) => {
    const week = `week-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'app',
      target: week,
      caption: `${week}: new version released`,
      metrics: { cost: 1 },
    })
    t += 1 + Math.ceil(k.suiteSize / 3) // a bigger suite takes longer to run
    const evalCost = 1 + Math.ceil(k.suiteSize / 3)
    const caught = bad && rng.next() < catchRate
    if (caught) {
      events.push(
        gate(t, week, false, `Gate fails ${week}: format regressed`, {
          cost: evalCost,
          defectsCaught: 1,
        }),
      )
      t += 1
      events.push({
        t,
        kind: 'done',
        actor: 'app',
        target: week,
        caption: `${week} upgrade held back; stays pinned`,
      })
    } else {
      events.push(
        gate(t, week, true, bad ? `Gate passes ${week}; it ${LEAK}` : `Gate passes ${week}`, {
          cost: evalCost,
        }),
      )
      t += 1
      if (bad) {
        events.push(
          {
            t,
            kind: 'done',
            actor: 'app',
            target: week,
            caption: `${week} upgrade ${LEAK}`,
          },
          {
            t: t + 1,
            kind: 'work',
            actor: 'app',
            target: week,
            caption: 'Users report it; team hotfixes (1 rework)',
            metrics: { cost: 3, rework: 1 },
          },
        )
        t += 1
      } else {
        events.push({
          t,
          kind: 'done',
          actor: 'app',
          target: week,
          caption: `${week} upgrade adopted safely`,
        })
      }
    }
    t += 1
  })
  events.push({ t, kind: 'done', actor: 'app', caption: 'Done: only tested versions went live' })
  return events
}

const leaked = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.kind === 'done' && e.caption?.endsWith(LEAK)).length

export default defineScene({
  roles: { without: 'floating', with: 'pinned' },
  measures: {
    gateFails: (tl) => tl.events.filter((e) => e.kind === 'gate-fail').length,
  },
  claims: [
    {
      says: 'pin plus eval gate means less rework when updates often break',
      knobs: { driftRate: 10, suiteSize: 9 },
      measure: 'rework',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'a tiny eval suite lets regressions through',
      knobs: { driftRate: 10, suiteSize: 1 },
      measure: 'rework',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { driftRate: 10, suiteSize: 9 } },
    },
    {
      says: 'eval runs are overhead when updates are harmless',
      knobs: { driftRate: 0, suiteSize: 9 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'the gate holds back breaking versions',
      knobs: { driftRate: 10, suiteSize: 9 },
      measure: 'gateFails',
      lane: 'with',
      is: 'more',
      than: 0,
    },
  ],
  presentation: {
    laneLabels: { floating: 'Floating alias (without)', pinned: 'Pinned + eval (with)' },
    failures: [
      { label: 'Show the failure case: tiny eval suite', knob: 'suiteSize', value: 1 },
      { label: 'Show where it helps: frequent silent updates', knob: 'driftRate', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: (t) => {
      const [x, y] = [leaked(t.floating), leaked(t.pinned)]
      const note = `Regressions shipped: ${x} with the floating alias, ${y} with pin and eval.`
      if (x === 0) return `${note} No update broke anything, so the eval runs were pure overhead.`
      if (y >= x)
        return `${note} The suite is too small to notice the format change: pinning alone is not protection.`
      return `${note} Pinning plus an eval run before upgrading pays for itself.`
    },
  },
  knobs: {
    driftRate: {
      label: 'Drift (0 = updates rarely break output, 10 = often)',
      min: 0,
      max: 10,
      default: 5,
    },
    suiteSize: { label: 'Eval suite size (cases)', min: 1, max: 10, default: 7 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${WEEKS} weekly provider updates; each breaks output format with chance 5% + 5% per drift point`,
    'The floating alias takes every update at once, so a breaking one reaches users before anyone notices',
    'The pinned lane runs the eval suite on each new version; it catches a breaking one with chance 10% per case (max 95%)',
    'Each eval run costs 1 + a third of the suite size in cost and ticks; a hotfix after users report costs 3 and counts as 1 rework',
    'A held-back upgrade stays on the pinned version at no extra cost',
  ],
  lanes: { floating, pinned },
})
