// Lesson: one big prompt vs a chain of small checked prompts, over six tasks.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const TASKS = 6
const WRONG = 'comes out wrong'
// Draws come first, so both lanes see the same luck whatever the knobs.
const drawsOf = (rng: Rng) => Array.from({ length: TASKS }, () => [rng.next(), rng.next()])

function single(rng: Rng, k: { difficulty: number }): SimEvent[] {
  const a = 'model'
  const pOk = 0.95 - 0.08 * k.difficulty
  const events: SimEvent[] = [{ t: 0, kind: 'spawn', actor: a, caption: 'one big call per task' }]
  drawsOf(rng).forEach(([u], i) => {
    const task = `task-${i + 1}`,
      t = 1 + i * 3
    const bad = u >= pOk
    events.push(
      {
        t,
        kind: 'work',
        actor: a,
        target: task,
        caption: `one call does ${task}`,
        metrics: { cost: 4 },
      },
      {
        t: t + 2,
        kind: 'done',
        actor: a,
        target: task,
        caption: bad ? `${task} ${WRONG}` : `${task} is right`,
        metrics: { quality: bad ? 0 : 1 },
      },
    )
  })
  events.push({ t: 1 + TASKS * 3, kind: 'done', actor: a, caption: 'Done: no checks in between' })
  return events
}

function chain(rng: Rng, k: { difficulty: number; steps: number }): SimEvent[] {
  const a = 'chain'
  const pOk = 0.97 - 0.02 * k.difficulty
  const pGateFail = 0.03 * k.difficulty
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: a, caption: `${k.steps} small calls per task` },
  ]
  let t = 1
  drawsOf(rng).forEach(([, u], i) => {
    const task = `task-${i + 1}`
    for (let s = 1; s <= k.steps; s++) {
      events.push({
        t,
        kind: 'work',
        actor: a,
        target: task,
        caption: `step ${s} of ${task}`,
        metrics: { cost: 2 },
      })
      t += 1
      // Deterministic spread of the gate check from the task draw.
      const fails = (u * 7 + s * 0.37) % 1 < pGateFail
      events.push(
        gate(t, task, !fails, fails ? `Gate fails step ${s}` : `Gate passes step ${s}`, {
          cost: 1,
          rework: fails ? 1 : 0,
        }),
      )
      t += 1
      if (fails) {
        events.push({
          t,
          kind: 'work',
          actor: a,
          target: task,
          caption: `step ${s} is redone`,
          metrics: { cost: 2 },
        })
        t += 1
      }
    }
    const bad = u >= pOk
    events.push({
      t,
      kind: 'done',
      actor: a,
      target: task,
      caption: bad ? `${task} ${WRONG}` : `${task} is right`,
      metrics: { quality: bad ? 0 : 1 },
    })
    t += 1
  })
  events.push({ t, kind: 'done', actor: a, caption: 'Done: every step was checked' })
  return events
}

export default defineScene({
  roles: { without: 'single', with: 'chain' },
  claims: [
    {
      says: 'on hard tasks the chain gets more right',
      knobs: { difficulty: 9, steps: 3 },
      measure: 'quality',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'on easy tasks the chain still costs more',
      knobs: { difficulty: 0, steps: 5 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'on easy tasks the chain is also slower',
      knobs: { difficulty: 0, steps: 5 },
      measure: 'ticks',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { single: 'One big call (without)', chain: 'Checked chain (with)' },
    failures: [
      {
        label: 'Show the failure case: easy task, long chain',
        knob: 'difficulty',
        value: 0,
      },
    ],
    metrics: ['ticks', 'cost', 'rework', 'quality'],
    verdict: ({ single: a, chain: b }) => {
      const [x, y] = [a.metrics.quality, b.metrics.quality]
      const note = `Right answers: ${x} with one call, ${y} with the chain.`
      if (y <= x) return `${note} The chain added time and cost for no quality gain.`
      return `${note} The chain pays for itself on this task.`
    },
  },
  knobs: {
    difficulty: {
      label: 'Task difficulty (0 = easy, 10 = hard)',
      min: 0,
      max: 10,
      default: 8,
    },
    steps: { label: 'Chain steps per task', min: 2, max: 5, default: 3 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${TASKS} tasks per lane, same luck in both lanes`,
    'One call costs 4 units; a chain step costs 2 plus 1 for its gate check',
    'One call is right with chance 95% minus 8% per difficulty point',
    'A chain is right with chance 97% minus 2% per difficulty point',
    'A failed gate (3% per difficulty point) redoes that step once',
    'Every step takes 1 tick; a single call takes 2 ticks',
  ],
  lanes: { single, chain },
})
