// Lesson: a small, well-described tool set vs a large, vague, overlapping one.
import { defineScene, type SimEvent, type Timeline } from '../../../src/core/scene.ts'

const TASKS = 6
const MAX_TRIES = 3
const CURATED = 6
const WRONG = 'picks the wrong tool'
// Per-attempt rolls are drawn up front so both lanes see the same luck.
const rollsOf = (rng: { next(): number }) =>
  Array.from({ length: TASKS }, () => Array.from({ length: MAX_TRIES }, () => rng.next()))

function lane(rolls: number[][], toolCount: number, wrongRate: number, intro: string): SimEvent[] {
  const a = 'agent'
  const listCost = 1 + toolCount * 0.1 // every call carries the tool list in context
  const events: SimEvent[] = [{ t: 0, kind: 'spawn', actor: a, caption: intro }]
  let t = 1
  rolls.forEach((r, i) => {
    const task = `task-${i + 1}`
    for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
      const wrong = attempt < MAX_TRIES && r[attempt - 1] < wrongRate
      events.push({
        t,
        kind: 'work',
        actor: a,
        target: task,
        caption: attempt === 1 ? `agent calls a tool for ${task}` : `agent retries ${task}`,
        metrics: { cost: listCost, rework: attempt > 1 ? 1 : 0 },
      })
      t += 2
      if (wrong) {
        events.push({
          t,
          kind: 'gate-fail',
          actor: a,
          target: task,
          caption: `agent ${WRONG} for ${task}`,
        })
        t += 1
        continue
      }
      events.push({ t, kind: 'done', actor: a, target: task, caption: `${task} done` })
      t += 1
      break
    }
  })
  events.push({ t, kind: 'done', actor: a, caption: 'Done: all tasks finished' })
  return events
}

const wrongPicks = (tl: Timeline) => tl.events.filter((e) => e.caption?.includes(WRONG)).length

export default defineScene({
  roles: { without: 'sprawl', with: 'curated' },
  measures: { wrongPicks },
  claims: [
    {
      says: 'a big vague catalogue costs more than a few clear tools',
      knobs: { toolCount: 20, clarity: 8 },
      measure: 'cost',
      lane: 'without',
      is: 'more',
      than: 'with',
    },
    {
      says: 'a big vague catalogue causes more wrong picks',
      knobs: { toolCount: 40, clarity: 8 },
      measure: 'wrongPicks',
      lane: 'without',
      is: 'more',
      than: 'with',
    },
    {
      says: 'thin descriptions break the curated set too',
      knobs: { toolCount: 5, clarity: 0 },
      measure: 'wrongPicks',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { sprawl: 'Many vague tools (without)', curated: 'Few clear tools (with)' },
    failures: [
      { label: 'Show the failure case: 40 vague tools', knob: 'toolCount', value: 40 },
      { label: 'Show the failure case: thin descriptions', knob: 'clarity', value: 0 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: ({ sprawl: a, curated: b }) => {
      const [x, y] = [wrongPicks(a), wrongPicks(b)]
      const note = `Wrong tool picks: ${x} with the sprawl, ${y} with the curated set.`
      if (y >= x) return `${note} Thin descriptions hurt even a small set.`
      return `${note} Fewer, clearer tools mean fewer retries.`
    },
  },
  knobs: {
    toolCount: {
      label: 'Tools in the sprawling catalogue',
      min: 5,
      max: 40,
      default: 20,
    },
    clarity: {
      label: 'Description clarity of the curated set (0 = thin, 10 = clear)',
      min: 0,
      max: 10,
      default: 8,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${TASKS} tasks, each needing one right tool`,
    `Sprawl lane: thin, overlapping descriptions; wrong-pick chance = 15% + 1.7% per tool (max 85%)`,
    `Curated lane: ${CURATED} tools; wrong-pick chance = 46% - 4% per clarity point (min 3%)`,
    'Each call costs 1 unit plus 0.1 per tool, because the tool list sits in context',
    `A wrong pick costs 2 ticks and a retry; after ${MAX_TRIES} tries the right tool is used`,
  ],
  lanes: {
    sprawl: (rng, k) =>
      lane(
        rollsOf(rng),
        k.toolCount,
        Math.min(0.85, 0.15 + 0.017 * k.toolCount),
        'agent sees many vague tools',
      ),
    curated: (rng, k) =>
      lane(
        rollsOf(rng),
        CURATED,
        Math.max(0.03, 0.46 - 0.04 * k.clarity),
        'agent sees a few clear tools',
      ),
  },
})
