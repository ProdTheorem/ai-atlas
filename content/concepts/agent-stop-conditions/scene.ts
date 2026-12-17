// Batch lesson: an agent loop with no stop condition vs a step cap.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const TASKS = 4,
  WALL = 14
type K = { impossible: number; cap: number }
const draws = (rng: Rng, k: K) =>
  Array.from({ length: TASKS }, () => ({
    stuck: rng.next() < k.impossible / 10,
    needs: 1 + Math.floor(rng.next() * 8),
  }))

function loop(rng: Rng, k: K, cap: number, actor: string): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor,
      caption:
        cap < WALL
          ? `agent loops, stopping after ${cap} steps per task`
          : `agent loops with no stop condition (only the ${WALL}-step wall)`,
    },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const task = `task-${i + 1}`,
      steps = d.stuck ? cap : Math.min(d.needs, cap)
    for (let s = 1; s <= steps; s++) {
      t += 1
      events.push({
        t,
        kind: 'work',
        actor,
        target: task,
        caption: `${task} step ${s}${d.stuck ? ': no progress, the tools cannot do this' : ''}`,
        metrics: d.stuck && s > 2 ? { cost: 1, rework: 1 } : { cost: 1 },
      })
    }
    const solved = !d.stuck && d.needs <= cap
    const cap_ =
      !solved && cap < WALL
        ? `${task} stopped at the cap after ${steps} steps${d.stuck ? ': handed back to a person' : ': it needed ' + d.needs + ' steps, so ' + CUT}`
        : `${task} hit the ${WALL}-step wall: ${steps} steps wasted`
    events.push({
      t: t + 0.5,
      kind: solved ? 'done' : 'gate-fail',
      actor,
      target: task,
      caption: solved ? `${task} solved in ${steps} steps` : cap_,
    })
  })
  return events
}

const uncapped = (rng: Rng, k: K) => loop(rng, k, WALL, 'agent')
const capped = (rng: Rng, k: K) => loop(rng, k, k.cap, 'agent')
const CUT = 'a solvable task was cut off'
const count = (tl: { events: SimEvent[] }, s: string) =>
  tl.events.filter((e) => e.caption?.includes(s)).length

export default defineScene({
  roles: { without: 'uncapped', with: 'capped' },
  measures: {
    cutOff: (tl) => tl.events.filter((e) => e.caption?.includes(CUT)).length,
  },
  claims: [
    {
      says: 'a cap saves steps on impossible tasks',
      knobs: { impossible: 10, cap: 6 },
      measure: 'cost',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'a low cap cuts off solvable tasks',
      knobs: { impossible: 0, cap: 2 },
      measure: 'cutOff',
      lane: 'with',
      is: 'more',
      than: 0,
    },
  ],
  presentation: {
    laneLabels: { uncapped: 'No stop condition (without)', capped: 'Step cap (with)' },
    failures: [
      { label: 'Show the failure case: cap too low', knob: 'cap', value: 2 },
      { label: 'Show where it helps: mostly impossible tasks', knob: 'impossible', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const [su, sc] = [count(t.uncapped, 'solved in'), count(t.capped, 'solved in')]
      const note = `Solved: ${su} uncapped, ${sc} capped. Steps spent: ${t.uncapped.metrics.cost} vs ${t.capped.metrics.cost}.`
      if (sc < su)
        return `${note} The cap was too low: it cut off tasks the agent would have finished.`
      if (t.capped.metrics.cost < t.uncapped.metrics.cost)
        return `${note} The cap saved steps without losing solved tasks.`
      return `${note} No impossible task cost anything extra here, so the cap changed little.`
    },
  },
  knobs: {
    impossible: { label: 'Share of tasks the agent cannot do (0-10)', min: 0, max: 10, default: 3 },
    cap: { label: 'Step cap per task (1-10)', min: 1, max: 10, default: 6 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${TASKS} tasks; each is impossible with chance 10% per impossible point`,
    'A possible task needs 1 to 8 steps (uniform); every step costs 1 and takes 1 tick',
    `An impossible task never progresses: without a cap it runs to the ${WALL}-step wall; steps beyond the second count as rework`,
    "The capped agent hands a stopped task back to a person; that person's time is not counted",
    'Only a step cap is modelled; budget and no-progress rules are cheaper variants of the same idea',
  ],
  lanes: { uncapped, capped },
})
