// Lesson: choosing a model by public leaderboard rank vs a small private eval.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const ROUNDS = 5
const MODELS = 3
const CASES_PER_TASK = 5

type Round = { fit: number[]; board: number[] }
// Draw first so both lanes face the same models. `fit` is the true pass rate on your work.
// One model per round is tuned for the board and gains inflated board score.
function roundsOf(rng: Rng, leak: number): Round[] {
  return Array.from({ length: ROUNDS }, () => {
    const fit = Array.from({ length: MODELS }, () => 0.4 + 0.4 * rng.next())
    const tuned = rng.int(0, MODELS - 1)
    const board = fit.map((f, m) => f + (m === tuned ? 0.04 * leak : 0))
    return { fit, board }
  })
}
const argmax = (xs: number[]) => xs.indexOf(Math.max(...xs))
const pts = (f: number) => Math.round(f * 100)

function leaderboard(rng: Rng, k: { leak: number }): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'agent', caption: 'agent picks the top leaderboard model' },
  ]
  roundsOf(rng, k.leak).forEach((r, i) => {
    const pick = argmax(r.board)
    events.push({
      t: 1 + i,
      kind: 'done',
      actor: 'agent',
      target: `round-${i + 1}`,
      caption: `round ${i + 1}: picks model ${pick + 1}`,
      metrics: { cost: 1, quality: pts(r.fit[pick]) },
    })
  })
  return events
}

function ownEval(rng: Rng, k: { leak: number; tasks: number; easy: number }): SimEvent[] {
  const cases = k.tasks * CASES_PER_TASK
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'agent', caption: `agent tests ${cases} own cases per model` },
  ]
  let t = 1
  roundsOf(rng, k.leak).forEach((r, i) => {
    // Easy tasks lift every model's pass rate towards 1, hiding differences.
    const wins = r.fit.map((f) => {
      const p = f + (1 - f) * (k.easy / 10)
      let n = 0
      for (let c = 0; c < cases; c++) if (rng.next() < p) n++
      return n
    })
    // Ties fall back to the leaderboard order.
    const best = Math.max(...wins)
    const tied = r.board.map((b, m) => (wins[m] === best ? b : -1))
    const pick = argmax(tied)
    events.push({
      t,
      kind: 'work',
      actor: 'agent',
      target: `round-${i + 1}`,
      caption: `round ${i + 1}: own eval, ${MODELS} models`,
      metrics: { cost: Math.ceil((cases * MODELS) / 5) },
    })
    t += Math.ceil(cases / 10)
    events.push({
      t,
      kind: 'done',
      actor: 'agent',
      target: `round-${i + 1}`,
      caption: `round ${i + 1}: picks model ${pick + 1}`,
      metrics: { quality: pts(r.fit[pick]) },
    })
    t += 1
  })
  return events
}

const quality = (tl: { metrics: { quality?: number } }) => tl.metrics.quality ?? 0

export default defineScene({
  roles: { without: 'leaderboard', with: 'ownEval' },
  claims: [
    {
      says: 'your own eval picks a better-fitting model',
      knobs: { leak: 10, tasks: 8, easy: 0 },
      measure: 'quality',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'a tiny eval picks worse than a bigger one',
      knobs: { leak: 10, tasks: 1, easy: 0 },
      measure: 'quality',
      lane: 'with',
      is: 'less',
      than: { lane: 'with', knobs: { leak: 10, tasks: 8, easy: 0 } },
    },
    {
      says: 'an eval that is too easy cannot tell models apart',
      knobs: { leak: 10, tasks: 8, easy: 10 },
      measure: 'quality',
      lane: 'with',
      is: 'equal',
      than: 'without',
    },
    {
      says: 'the own eval costs more than reading a rank',
      knobs: { leak: 10, tasks: 8, easy: 0 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { leaderboard: 'Leaderboard rank (without)', ownEval: 'Own eval (with)' },
    failures: [
      { label: 'Show the failure case: tiny eval', knob: 'tasks', value: 1 },
      { label: 'Show the failure case: eval too easy', knob: 'easy', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'quality'],
    verdict: (t) => {
      const [x, y] = [quality(t.leaderboard), quality(t.ownEval)]
      const note = `Fit of picked models (points over ${ROUNDS} rounds): ${x} by rank, ${y} by own eval.`
      if (y <= x) return `${note} Your eval was too small or too easy to beat the rank.`
      return `${note} A small private eval found the better fit.`
    },
  },
  knobs: {
    leak: { label: 'Leaderboard tuning (0 = none, 10 = strong)', min: 0, max: 10, default: 6 },
    tasks: { label: `Own tasks (x${CASES_PER_TASK} cases each)`, min: 1, max: 10, default: 6 },
    easy: { label: 'Task easiness (0 = hard, 10 = all pass)', min: 0, max: 10, default: 0 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${ROUNDS} rounds, ${MODELS} candidate models each`,
    'True fit on your work is a pass rate between 40% and 80% per model',
    'One model per round is tuned: its board score gains 4 points per tuning step',
    'Own eval runs cases per task x 5 per model; ties fall back to the rank',
    'Easy tasks lift every pass rate towards 100%, hiding differences',
  ],
  lanes: { leaderboard, ownEval },
})
