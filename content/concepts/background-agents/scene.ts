// Batch lesson: supervising an agent live vs letting it run in the background and reviewing its PR.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const TASKS = 4
type K = { vague: number }
const draws = (rng: Rng, k: K) =>
  Array.from({ length: TASKS }, () => ({
    steps: 3 + Math.floor(rng.next() * 4),
    bad: rng.next() < k.vague / 10,
  }))

function run(rng: Rng, k: K, background: boolean): SimEvent[] {
  const actor = 'agent'
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor,
      caption: background ? 'runs unattended, returns a PR' : 'you watch every step',
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const target = `task-${i + 1}`
    if (!background) {
      for (let s = 1; s <= d.steps; s++) {
        t += 1
        events.push({
          t,
          kind: 'work',
          actor,
          target,
          caption: `${target} step ${s}: you watch`,
          metrics: { cost: 1 },
        })
      }
      events.push({ t: t + 0.5, kind: 'done', actor, target, caption: `${target} done` })
      return
    }
    t += 1
    events.push({
      t,
      kind: 'work',
      actor,
      target,
      caption: `${target} runs while you work elsewhere`,
    })
    t += 1
    events.push({
      t,
      kind: 'work',
      actor,
      target,
      caption: `${target} PR returned, you review`,
      metrics: { cost: 1 },
    })
    if (d.bad) {
      t += 1
      events.push({
        t,
        kind: 'gate-fail',
        actor,
        target,
        caption: `${target} PR rejected: vague task`,
        metrics: { rework: 1 },
      })
      for (let s = 1; s <= d.steps; s++) {
        t += 1
        events.push({
          t,
          kind: 'work',
          actor,
          target,
          caption: `${target} redo step ${s}: you`,
          metrics: { cost: 1 },
        })
      }
    } else events.push({ t: t + 0.5, kind: 'done', actor, target, caption: `${target} PR merged` })
  })
  return events
}

export default defineScene({
  roles: { without: 'foreground', with: 'background' },
  claims: [
    {
      says: 'background runs spend less of your attention',
      knobs: { vague: 0 },
      measure: 'cost',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'vague tasks cost more than doing them live',
      knobs: { vague: 10 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: {
      foreground: 'You supervise live (without)',
      background: 'Background agent, PR back (with)',
    },
    failures: [
      { label: 'Show the failure case: vague tasks', knob: 'vague', value: 10 },
      { label: 'Show where it helps: clear tasks', knob: 'vague', value: 0 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const [a, b] = [t.foreground.metrics.cost, t.background.metrics.cost]
      const note = `Your attention: ${a} watching live, ${b} with background runs. PRs rejected: ${t.background.metrics.rework}.`
      if (b > a) return `${note} Vague tasks came back wrong, so you reviewed and redid them.`
      if (b < a) return `${note} You only spent attention on review.`
      return `${note} Both lanes cost the same attention.`
    },
  },
  knobs: {
    vague: { label: 'Share of tasks too vague to hand off (0-10)', min: 0, max: 10, default: 2 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${TASKS} tasks of 3 to 6 steps each (uniform)`,
    'Watching live costs 1 attention per step; reviewing a PR costs 1',
    'A vague task returns a wrong PR with chance 10% per vague point; you reject it and redo it live',
    'The agent run itself costs you nothing; compute cost, time and sandbox setup are not modelled',
  ],
  lanes: { foreground: (rng, k) => run(rng, k, false), background: (rng, k) => run(rng, k, true) },
})
