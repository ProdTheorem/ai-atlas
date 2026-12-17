// Lesson: a long session kept as a raw transcript vs compacted into a summary plus a notes file.
import { defineScene, type SimEvent, type Timeline } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const STEPS = 10
const FIRST_LOOKBACK = 4 // from this step on, work depends on an earlier decision
const KEY_RATE = 0.5 // share of decisions the agent writes to the notes file
const REDO = 3
const LOST = 'is lost: agent redoes work'
const RELOAD = 'is kept: no redo'

// All draws happen up front, so both lanes see the same session whatever the knobs.
function plan(rng: Rng) {
  const key = Array.from({ length: STEPS + 1 }, () => rng.next() < KEY_RATE)
  const roll = Array.from({ length: STEPS + 1 }, () => rng.next())
  const need = Array.from({ length: STEPS + 1 }, (_, s) =>
    s >= FIRST_LOOKBACK ? rng.int(1, s - 1) : 0,
  )
  return { key, roll, need }
}

function run(
  rng: Rng,
  survives: (s: number, d: number, p: ReturnType<typeof plan>) => boolean,
  prep: (s: number, t: number, p: ReturnType<typeof plan>) => SimEvent[],
): SimEvent[] {
  const p = plan(rng)
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'agent', caption: 'long session starts' },
  ]
  let t = 1
  for (let s = 1; s <= STEPS; s++) {
    const pre = prep(s, t, p)
    events.push(...pre)
    t += pre.length
    events.push({
      t,
      kind: 'work',
      actor: 'agent',
      target: `step-${s}`,
      caption: `step ${s}: decision ${s} made`,
      metrics: { cost: 1, quality: 1 },
    })
    t += 1
    const d = p.need[s]
    if (d > 0) {
      const ok = survives(s, d, p)
      events.push({
        t,
        kind: ok ? 'message' : 'wait',
        actor: 'agent',
        target: `decision-${d}`,
        caption: ok ? `decision ${d} ${RELOAD}` : `decision ${d} ${LOST}`,
        metrics: ok ? {} : { cost: REDO, rework: 1, quality: -1 },
      })
      t += 1
    }
  }
  events.push({ t, kind: 'done', actor: 'agent', caption: 'Session ends' })
  return events
}

function raw(rng: Rng, k: { window: number }): SimEvent[] {
  // The window overflows: decisions older than `window` steps fall off the front.
  return run(
    rng,
    (s, d) => s - d <= k.window,
    () => [],
  )
}

function compacted(rng: Rng, k: { window: number; squeeze: number }): SimEvent[] {
  const drop = 0.09 * k.squeeze // chance a non-noted old decision is squeezed out
  return run(
    rng,
    (s, d, p) => s - d <= k.window || p.key[d] || p.roll[d] >= drop,
    (s, t, p) => {
      const out: SimEvent[] = []
      if (p.key[s - 1] && s > 1)
        out.push({
          t,
          kind: 'message',
          actor: 'agent',
          target: 'notes',
          caption: `notes file saves decision ${s - 1}`,
          metrics: { cost: 1 },
        })
      if (s > k.window)
        out.push({
          t: t + out.length,
          kind: 'work',
          actor: 'agent',
          target: 'summary',
          caption: 'old turns compacted to summary',
          metrics: { cost: 1 },
        })
      return out
    },
  )
}

const redone = (tl: Timeline) => tl.events.filter((e) => e.caption?.endsWith(LOST)).length

export default defineScene({
  roles: { without: 'raw', with: 'compacted' },
  measures: { redone },
  claims: [
    {
      says: 'compaction with notes causes less rework than the raw transcript',
      knobs: { squeeze: 3 },
      measure: 'rework',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'over-aggressive compaction loses decisions and causes more rework',
      knobs: { squeeze: 10 },
      measure: 'redone',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { squeeze: 0 } },
    },
    {
      says: 'with a roomy window the raw transcript is cheaper',
      knobs: { window: 8, squeeze: 0 },
      measure: 'cost',
      lane: 'without',
      is: 'less',
      than: 'with',
    },
  ],
  presentation: {
    laneLabels: { raw: 'Raw transcript (without)', compacted: 'Summary + notes (with)' },
    failures: [
      { label: 'Show the failure case: over-aggressive compaction', knob: 'squeeze', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'quality'],
    verdict: ({ raw: a, compacted: b }) => {
      const [x, y] = [redone(a), redone(b)]
      const note = `Decisions lost and redone: ${x} raw, ${y} compacted.`
      if (y >= x && x > 0)
        return `${note} Compaction squeezed out too much: it lost as much as overflow.`
      if (x === 0) return `${note} The window was big enough; compaction was pure overhead.`
      return `${note} Compaction plus notes keeps the key decisions at a small extra cost.`
    },
  },
  knobs: {
    window: {
      label: 'Window size (steps the agent still sees)',
      min: 3,
      max: 8,
      default: 3,
    },
    squeeze: {
      label: 'Compaction aggressiveness (0 = gentle, 10 = harsh)',
      min: 0,
      max: 10,
      default: 3,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${STEPS} steps, each makes one decision (1 cost); from step ${FIRST_LOOKBACK} on, each step depends on one earlier decision`,
    'Raw lane: decisions older than the window fall off, so using one forces a redo',
    `A redo costs ${REDO} units and 1 rework; a missed decision also loses 1 quality point`,
    `Compaction lane: old turns become a summary (1 cost per step); ${KEY_RATE * 100}% of decisions are also saved to a notes file (1 cost) and never lost`,
    'Other old decisions survive the summary with a chance of 1 minus 9% per aggressiveness point',
  ],
  lanes: { raw, compacted },
})
