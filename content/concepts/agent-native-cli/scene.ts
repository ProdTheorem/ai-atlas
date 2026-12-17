// Lesson: an agent finishing a task through a GUI vs through a CLI with a machine-readable contract.
import { defineScene, type SimEvent, type Timeline } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const MISCLICK_RATE = 0.2
const MAX_TRIES = 4
const GUESSED = 'guessed flag fails'
const a = 'agent'

function gui(rng: Rng, k: { steps: number }): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: a, caption: 'agent clicks through the screens' },
  ]
  let t = 0
  for (let s = 1; s <= k.steps; s++) {
    for (let tries = 1; ; tries++) {
      events.push({
        t,
        kind: 'work',
        actor: a,
        target: `step-${s}`,
        caption: tries === 1 ? `reads screen, clicks step ${s}` : `retries click, step ${s}`,
        metrics: { cost: 3, rework: tries > 1 ? 1 : 0 },
      })
      t += 2
      if (rng.next() >= MISCLICK_RATE || tries === MAX_TRIES) break
    }
  }
  events.push({ t, kind: 'done', actor: a, caption: 'Done: every step clicked through' })
  return events
}

function cli(rng: Rng, k: { steps: number; clarity: number }): SimEvent[] {
  const base = (10 - k.clarity) * 0.08 // unclear contract: the agent must guess flags
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: a, caption: 'agent calls the command line' },
  ]
  let t = 0
  let errors = 0
  for (let s = 1; s <= k.steps; s++) {
    for (let tries = 1; ; tries++) {
      events.push({
        t,
        kind: 'work',
        actor: a,
        target: `step-${s}`,
        caption: tries === 1 ? `runs command for step ${s}` : `guesses new flags, step ${s}`,
        metrics: { cost: 1, rework: tries > 1 ? 1 : 0 },
      })
      t += 1
      const p = Math.min(0.95, base + 0.1 * errors) // earlier errors make later guesses worse
      const fails = rng.next() < p
      if (!fails || tries === MAX_TRIES) break
      errors++
      events.push(gate(t, `step-${s}`, false, `step ${s}: ${GUESSED}`, { cost: 1 }, 'cli'))
      t += 1
    }
  }
  events.push({ t, kind: 'done', actor: a, caption: 'Done: every command ran' })
  return events
}

const wrongGuesses = (tl: Timeline) => tl.events.filter((e) => e.caption?.endsWith(GUESSED)).length

export default defineScene({
  roles: { without: 'gui', with: 'cli' },
  measures: { wrongGuesses },
  claims: [
    {
      says: 'a clear command contract is cheaper than clicking through screens',
      knobs: { clarity: 8, steps: 5 },
      measure: 'cost',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'an unclear contract costs more than the screens',
      knobs: { clarity: 0, steps: 5 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'an unclear contract causes more wrong guesses than a clear one',
      knobs: { clarity: 0, steps: 5 },
      measure: 'wrongGuesses',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { clarity: 9, steps: 5 } },
    },
  ],
  presentation: {
    laneLabels: { gui: 'Clicks through UI (without)', cli: 'CLI with contract (with)' },
    failures: [{ label: 'Show the failure case: unclear contract', knob: 'clarity', value: 0 }],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: ({ gui: x, cli: y }) => {
      const note = `Cost: ${x.metrics.cost} clicking, ${y.metrics.cost} on the command line; wrong guesses: ${wrongGuesses(y)}.`
      return y.metrics.cost >= x.metrics.cost
        ? `${note} The contract is unclear: guessed flags and compounding errors erase the CLI's advantage.`
        : `${note} A clear contract makes the CLI cheaper and steadier than clicking.`
    },
  },
  knobs: {
    clarity: {
      label: 'Contract clarity (0 = unclear, 10 = fully documented)',
      min: 0,
      max: 10,
      default: 8,
    },
    steps: { label: 'Steps in the task', min: 3, max: 8, default: 5 },
  },
  assumptions: [
    'Toy model, not a benchmark: the same task, with a knob for the number of steps',
    `UI lane: each step costs 3 units and 2 ticks (read screen, click); a misclick (${MISCLICK_RATE * 100}%) means a retry`,
    'CLI lane: each command costs 1 unit and 1 tick; a failed guess costs 1 more unit and tick',
    'Chance a command fails = 8% per clarity point missing, plus 10% per earlier error (errors compound)',
    `Each step gives up retrying after ${MAX_TRIES} tries in both lanes`,
    'The CLI-Anything claims behind this idea are author claims, not independent measurements',
  ],
  lanes: { gui, cli },
})
