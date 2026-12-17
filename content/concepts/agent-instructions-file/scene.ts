// Batch lesson: an agent guessing repo conventions vs reading an instructions file.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const CONVENTIONS = ['build', 'test', 'naming']
type K = { tasks: number; stale: number }
const draws = (rng: Rng, k: K) =>
  Array.from({ length: k.tasks }, () =>
    CONVENTIONS.map(() => ({ guessOk: rng.next() < 0.5, ruleStale: rng.next() < k.stale / 10 })),
  )

function run(rng: Rng, k: K, file: boolean): SimEvent[] {
  const actor = 'agent'
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor,
      caption: file ? 'reads AGENTS.md first' : 'guesses the conventions',
    },
  ]
  let t = 0
  draws(rng, k).forEach((task, i) => {
    const target = `task-${i + 1}`
    task.forEach((d, j) => {
      t += 1
      const ok = file ? !d.ruleStale : d.guessOk,
        name = CONVENTIONS[j]
      events.push({
        t,
        kind: ok ? 'work' : 'gate-fail',
        actor,
        target,
        caption: ok
          ? `${name} convention right`
          : `${name} convention wrong${file ? ': stale rule' : ''}`,
        metrics: ok ? { cost: 1 } : { cost: 2, rework: 1 },
      })
    })
  })
  return events
}

export default defineScene({
  roles: { without: 'guess', with: 'file' },
  claims: [
    {
      says: 'an accurate file means fewer wrong conventions',
      knobs: { stale: 0 },
      measure: 'rework',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'a stale file is worse than guessing',
      knobs: { stale: 10 },
      measure: 'rework',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { guess: 'No file, agent guesses (without)', file: 'Instructions file (with)' },
    failures: [
      { label: 'Show the failure case: stale file', knob: 'stale', value: 10 },
      { label: 'Show where it helps: accurate file', knob: 'stale', value: 0 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const [a, b] = [t.guess.metrics.rework, t.file.metrics.rework]
      const note = `Wrong conventions: ${a} guessing, ${b} with the file.`
      if (b > a) return `${note} The file was stale, so the agent followed wrong rules.`
      if (b < a) return `${note} The file saved the agent from guessing.`
      return `${note} The file changed little here.`
    },
  },
  knobs: {
    tasks: { label: 'Tasks run (2-8)', min: 2, max: 8, default: 5 },
    stale: { label: 'Share of file rules out of date (0-10)', min: 0, max: 10, default: 1 },
  },
  assumptions: [
    'Toy model, not a benchmark: each task needs 3 conventions (build, test, naming)',
    'A guessing agent gets each right with chance 50%; the file lane gets each right unless that rule is stale',
    'A wrong convention costs 2 and counts as rework; a right one costs 1',
    'Nested files, file length and context cost are not modelled; the lesson text covers them',
  ],
  lanes: { guess: (rng, k) => run(rng, k, false), file: (rng, k) => run(rng, k, true) },
})
