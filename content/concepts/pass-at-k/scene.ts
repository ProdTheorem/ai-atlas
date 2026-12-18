// Lesson: judging a non-deterministic agent change by one run vs k runs.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const CHANGES = 6
const WRONG = 'wrong call'
const RIGHT = 'correct call'
const GOOD_RATE = 0.85 // a good change passes 85% of runs
const BAD_RATE = 0.3 // a bad change still passes 30% of runs
const ACCEPT_SHARE = 0.55

type Change = { good: boolean }
// Draw the truth first so both lanes judge the same changes.
const changesOf = (rng: Rng): Change[] =>
  Array.from({ length: CHANGES }, () => ({ good: rng.next() < 0.5 }))

// One run: the change passes with its true rate, then the grader may flip the result.
const observe = (rng: Rng, c: Change, flake: number) => {
  const passed = rng.next() < (c.good ? GOOD_RATE : BAD_RATE)
  return rng.next() < flake ? !passed : passed
}

function judge(rng: Rng, flake: number, runsPer: number, intro: string): SimEvent[] {
  const events: SimEvent[] = [{ t: 0, kind: 'spawn', actor: 'agent', caption: intro }]
  let t = 1
  changesOf(rng).forEach((c, i) => {
    const name = `change-${i + 1}`
    let passes = 0
    for (let r = 1; r <= runsPer; r++) {
      const ok = observe(rng, c, flake)
      if (ok) passes++
      events.push({
        t,
        kind: 'work',
        actor: 'agent',
        target: name,
        caption: `${name} run ${r}: ${ok ? 'pass' : 'fail'}`,
        metrics: { cost: 1 },
      })
      t += 1
    }
    const accept = passes * 100 > runsPer * ACCEPT_SHARE * 100
    const right = accept === c.good
    events.push(
      gate(
        t,
        name,
        accept,
        `${name} ${accept ? 'accepted' : 'rejected'}: ${right ? RIGHT : WRONG}`,
        right ? undefined : { rework: 1 },
      ),
    )
    t += 1
  })
  events.push({ t, kind: 'done', actor: 'agent', caption: 'Done: every change judged' })
  return events
}

const oneRun = (rng: Rng, k: { flake: number }) =>
  judge(rng, k.flake / 10, 1, 'agent judges each change by one run')
const kRuns = (rng: Rng, k: { flake: number; runs: number }) =>
  judge(rng, k.flake / 10, k.runs, `agent runs each change ${k.runs} times`)

const wrongCalls = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.caption?.endsWith(WRONG)).length

export default defineScene({
  roles: { without: 'oneRun', with: 'kRuns' },
  measures: { wrongCalls },
  claims: [
    {
      says: 'several runs get fewer verdicts wrong',
      knobs: { runs: 7, flake: 0 },
      measure: 'wrongCalls',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'several runs cost more',
      knobs: { runs: 7, flake: 0 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'with k = 1 there is no benefit',
      knobs: { runs: 1, flake: 0 },
      measure: 'wrongCalls',
      lane: 'with',
      is: 'equal',
      than: 'without',
    },
    {
      says: 'a flaky grader brings the errors back',
      knobs: { runs: 7, flake: 4 },
      measure: 'wrongCalls',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { runs: 7, flake: 0 } },
    },
  ],
  presentation: {
    laneLabels: { oneRun: 'One run (without)', kRuns: 'k runs (with)' },
    failures: [
      { label: 'Show the failure case: k too small', knob: 'runs', value: 1 },
      { label: 'Show the failure case: flaky grader', knob: 'flake', value: 4 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    metricLabels: { rework: 'Wrong verdicts (lower is better)' },
    verdict: (t) => {
      const [x, y] = [wrongCalls(t.oneRun), wrongCalls(t.kRuns)]
      const note = `Wrong verdicts: ${x} with one run, ${y} with k runs.`
      if (y >= x)
        return `${note} The extra runs did not help: k is too small or the grader is noisy.`
      return `${note} Repeated runs paid for their cost.`
    },
  },
  knobs: {
    runs: { label: 'Runs per change (k)', min: 1, max: 10, default: 5 },
    flake: { label: 'Grader flakiness (0 = reliable, 5 = flips 50%)', min: 0, max: 5, default: 0 },
  },
  assumptions: [
    `Toy model, not a benchmark: ${CHANGES} changes, half truly good, half truly bad`,
    'A good change passes 85% of runs, a bad one 30%: neither is deterministic',
    'The grader flips each result with chance flakiness x 10%',
    'k runs accept a change when more than 55% pass; one run accepts on a pass',
    'Each run costs 1 and takes 1 tick; runs are sequential',
  ],
  lanes: { oneRun, kRuns },
})
