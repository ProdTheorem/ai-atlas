// Batch lesson: trusting a judge's agreement score vs checking its recall against human labels.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const N = 12
const MISSED = 'judge MISSES it'
type K = { badShare: number; strictness: number }
const draws = (rng: Rng, k: K) =>
  Array.from({ length: N }, () => {
    const bad = rng.next() < k.badShare / 20
    return {
      bad,
      flag: rng.next() < (bad ? 0.3 + 0.07 * k.strictness : 0.03 + 0.03 * k.strictness),
      human: rng.next(),
    }
  })

function raw(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'judge',
      caption: 'judge marks every output good or bad; the team reports its agreement rate',
    },
  ]
  draws(rng, k).forEach((d, i) => {
    const o = `output-${i + 1}`
    const cap = d.bad
      ? d.flag
        ? `${o} is bad: judge flags it`
        : `${o} is bad: ${MISSED}`
      : d.flag
        ? `${o} is good: judge false alarm`
        : `${o} is good: judge passes it`
    events.push({
      t: i,
      kind: 'work',
      actor: 'judge',
      target: o,
      caption: `judge reads ${o}`,
      metrics: { cost: 1 },
    })
    events.push({
      t: i + 1,
      kind: 'done',
      actor: 'judge',
      target: o,
      caption: cap,
      metrics: d.bad && !d.flag ? { rework: 1 } : undefined,
    })
  })
  return events
}

function calibrated(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'judge',
      caption: 'judge runs as before, and a person labels every third output it passed',
    },
  ]
  let passed = 0,
    t = 0
  draws(rng, k).forEach((d, i) => {
    const o = `output-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'judge',
      target: o,
      caption: `judge reads ${o}`,
      metrics: { cost: 1 },
    })
    t += 1
    if (d.flag) {
      events.push({
        t,
        kind: 'done',
        actor: 'judge',
        target: o,
        caption: d.bad ? `${o} is bad: judge flags it` : `${o} is good: judge false alarm`,
        metrics: d.bad ? { defectsCaught: 1 } : undefined,
      })
      return
    }
    passed += 1
    if (passed % 3 === 0) {
      events.push({
        t,
        kind: 'work',
        actor: 'human',
        target: o,
        caption: `person labels ${o} (cost 3)`,
        metrics: { cost: 3 },
      })
      t += 1
      events.push({
        t,
        kind: d.bad ? 'gate-fail' : 'gate-pass',
        actor: 'human',
        target: o,
        caption: d.bad
          ? `${o} is bad: the person catches what the judge passed`
          : `${o} is good: the person agrees with the judge`,
        metrics: d.bad ? { defectsCaught: 1 } : undefined,
      })
    } else {
      events.push({
        t,
        kind: 'done',
        actor: 'judge',
        target: o,
        caption: d.bad ? `${o} is bad: ${MISSED}` : `${o} is good: judge passes it`,
        metrics: d.bad ? { rework: 1 } : undefined,
      })
    }
  })
  return events
}

const count = (tl: { events: SimEvent[] }, s: string) =>
  tl.events.filter((e) => e.caption?.includes(s)).length

export default defineScene({
  roles: { without: 'raw', with: 'calibrated' },
  measures: {
    missed: (tl) => tl.events.filter((e) => e.caption?.includes(MISSED)).length,
    personCatches: (tl) =>
      tl.events.filter((e) => e.caption?.includes('the person catches')).length,
  },
  claims: [
    {
      says: 'a lenient raw judge misses bad outputs',
      knobs: { badShare: 4, strictness: 0 },
      measure: 'missed',
      lane: 'without',
      is: 'more',
      than: 0,
    },
    {
      says: 'calibration against labels catches them',
      knobs: { badShare: 4, strictness: 0 },
      measure: 'personCatches',
      lane: 'with',
      is: 'more',
      than: 0,
    },
  ],
  presentation: {
    laneLabels: {
      raw: 'Trust agreement (without)',
      calibrated: 'Check recall with human labels (with)',
    },
    failures: [
      { label: 'Show the failure case: lenient judge', knob: 'strictness', value: 0 },
      { label: 'Show where it helps: strict judge', knob: 'strictness', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: (t) => {
      const missed = count(t.raw, MISSED),
        flagged = count(t.raw, 'judge flags')
      const bad = missed + flagged,
        alarms = count(t.raw, 'false alarm')
      const agree = Math.round(((N - missed - alarms) / N) * 100)
      const note = `Raw judge: ${agree}% agreement with the truth, but it missed ${missed} of ${bad} bad outputs. With human labels the team learns this and sees ${count(t.calibrated, 'person catches')} of the misses.`
      if (bad > 0 && missed / bad >= 0.5)
        return `${note} High agreement, poor recall: the number looked fine and hid the problem.`
      return `${note} This judge was strict enough here, but only labels would have told you.`
    },
  },
  knobs: {
    badShare: {
      label: 'Share of outputs that are bad (0-10, so 0-50%)',
      min: 0,
      max: 10,
      default: 4,
    },
    strictness: {
      label: 'Judge strictness (higher flags more, including good outputs)',
      min: 0,
      max: 10,
      default: 3,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${N} outputs; each is bad with chance 5% per badShare point`,
    'The judge flags a bad output with chance 30% + 7% per strictness point, and a good one (false alarm) with chance 3% + 3% per point',
    "Agreement is the share of outputs where the judge's verdict matches the truth",
    'A person labels every third output the judge passed and is always right; the lane cannot see unlabelled misses',
    'Twelve items is far too few for real calibration: use dozens of labelled cases with enough bad ones',
  ],
  lanes: { raw, calibrated },
})
