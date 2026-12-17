// Lesson: one fixed thinking budget for every task vs a budget matched to task difficulty.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const TASKS = 8
const WRONG = 'is wrong'
const EASY_BUDGET = 2
const HARD_BUDGET = 10
const MS_PER_UNIT = 100 // latency per budget unit
type K = { difficulty: number; budget: number }
// Draw first so both lanes see the same tasks and the same luck.
const draws = (rng: Rng, k: K) =>
  Array.from({ length: TASKS }, () => ({ hard: rng.next() < k.difficulty / 10, luck: rng.next() }))
// Easy tasks are right 92% of the time at any budget; hard ones improve with budget.
const pCorrect = (hard: boolean, budget: number) =>
  hard ? Math.min(0.95, 0.3 + 0.065 * budget) : 0.92

function lane(
  actor: string,
  spawn: string,
  doneCaption: string,
  budgetFor: (hard: boolean, k: K) => number,
) {
  return (rng: Rng, k: K): SimEvent[] => {
    const events: SimEvent[] = [
      { t: 0, kind: 'spawn', actor, caption: spawn.replace('#', String(k.budget)) },
    ]
    let t = 0
    draws(rng, k).forEach((d, i) => {
      const task = `task-${i + 1}`
      const b = budgetFor(d.hard, k)
      const dur = 1 + Math.round(b / 3)
      const wrong = d.luck >= pCorrect(d.hard, b)
      events.push(
        {
          t,
          kind: 'work',
          actor,
          target: task,
          caption: `${d.hard ? 'hard' : 'easy'} ${task}: budget ${b}`,
          metrics: { cost: b, latency: b * MS_PER_UNIT },
        },
        {
          t: t + dur,
          kind: 'done',
          actor,
          target: task,
          caption: `${task} ${wrong ? WRONG : 'is correct'}`,
          metrics: { quality: wrong ? 0 : 1 },
        },
      )
      t += dur
    })
    events.push({ t, kind: 'done', actor, caption: doneCaption })
    return events
  }
}

const fixed = lane(
  'fixed',
  'one fixed budget of # for every task',
  'Done: same budget every task',
  (_h, k) => k.budget,
)
const matched = lane(
  'matched',
  'budget matched to task difficulty',
  'Done: budget matched per task',
  (hard) => (hard ? HARD_BUDGET : EASY_BUDGET),
)

export default defineScene({
  roles: { without: 'fixed', with: 'matched' },
  claims: [
    {
      says: 'a matched budget answers more tasks correctly than a mid fixed one',
      knobs: { difficulty: 5, budget: 5 },
      measure: 'quality',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'a maximum fixed budget on easy tasks costs more',
      knobs: { difficulty: 0, budget: 10 },
      measure: 'cost',
      lane: 'without',
      is: 'more',
      than: 'with',
    },
    {
      says: 'a maximum fixed budget on easy tasks is slower',
      knobs: { difficulty: 0, budget: 10 },
      measure: 'latency',
      lane: 'without',
      is: 'more',
      than: 'with',
    },
    {
      says: 'on hard tasks the matched budget costs more but is more correct',
      knobs: { difficulty: 10, budget: 3 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { fixed: 'Fixed budget (without)', matched: 'Matched budget (with)' },
    failures: [
      { label: 'Show the failure case: max budget on easy tasks', knob: 'difficulty', value: 0 },
    ],
    metrics: ['ticks', 'cost', 'latency', 'quality'],
    verdict: ({ fixed: a, matched: b }) => {
      const [qa, qb] = [a.metrics.quality ?? 0, b.metrics.quality ?? 0]
      const note = `Correct: ${qa} fixed, ${qb} matched. Cost: ${a.metrics.cost} fixed, ${b.metrics.cost} matched.`
      if (qb <= qa && b.metrics.cost < a.metrics.cost)
        return `${note} The fixed budget bought no extra quality.`
      if (qb > qa) return `${note} Matching the budget answered more tasks correctly.`
      return `${note} Matching saved nothing here.`
    },
  },
  knobs: {
    difficulty: {
      label: 'Share of hard tasks (0 = all easy, 10 = all hard)',
      min: 0,
      max: 10,
      default: 5,
    },
    budget: { label: 'Fixed budget (1 = tiny, 10 = max)', min: 1, max: 10, default: 5 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${TASKS} tasks; each is hard with chance difficulty/10`,
    'Budget is in abstract units: cost = budget, latency = 100 ms per unit',
    `Matched lane uses budget ${EASY_BUDGET} on easy tasks and ${HARD_BUDGET} on hard ones, assuming difficulty is judged correctly`,
    'Easy tasks are right 92% of the time at any budget',
    'Hard tasks are right 30% + 6.5% per budget unit, capped at 95%',
  ],
  lanes: { fixed, matched },
})
