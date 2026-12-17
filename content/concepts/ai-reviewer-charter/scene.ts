// Lesson: an AI code reviewer with no written rules vs one with a charter (default approve, escalate on triggers, ignore PR text).
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const PRS = 6
const MISS = 'risky change approved'
type K = { risky: number; strict: number; injected: number }
// Draw first so both lanes review the same PRs.
const draws = (rng: Rng, k: K) =>
  Array.from({ length: PRS }, () => ({
    risky: rng.next() < 0.05 * k.risky,
    nitpick: rng.next() < 0.5,
    sways: rng.next() < 0.05 * k.injected,
    overEscalate: rng.next() < 0.06 * k.strict,
    drifts: rng.next() < 0.4,
  }))

function unwritten(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'reviewer', caption: 'reviewer has no written rules' },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const pr = `pr-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'reviewer',
      target: pr,
      caption: `reviewer reads ${pr}`,
      metrics: { cost: 1 },
    })
    // Without rules the verdict drifts: risky PRs are missed often, safe ones collect nits.
    const miss = d.risky && (d.drifts || d.sways)
    if (miss) {
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'reviewer',
        target: pr,
        caption: `${pr}: ${MISS}`,
      })
    } else if (d.nitpick && !d.risky) {
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'reviewer',
        target: pr,
        caption: `${pr}: five nits, author reworks`,
        metrics: { rework: 1 },
      })
    } else {
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'reviewer',
        target: pr,
        caption: `${pr} reviewed`,
      })
    }
    t += 2
  })
  events.push({ t, kind: 'done', actor: 'reviewer', caption: 'Done: verdicts vary by mood' })
  return events
}

function charter(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'reviewer', caption: 'reviewer follows the charter' },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const pr = `pr-${i + 1}`
    events.push({
      t,
      kind: 'work',
      actor: 'reviewer',
      target: pr,
      caption: `reviewer reads ${pr}`,
      metrics: { cost: 1 },
    })
    t += 1
    if (d.risky) {
      events.push(
        gate(t, pr, false, `Trigger matches ${pr}: escalate to owner`, { defectsCaught: 1 }),
      )
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'reviewer',
        target: pr,
        caption: `${pr} sent to owner`,
      })
    } else if (d.overEscalate) {
      events.push(
        gate(t, pr, false, `Charter escalates safe ${pr}: owner waits`, { rework: 1, cost: 2 }),
      )
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'reviewer',
        target: pr,
        caption: `${pr} approved late`,
      })
    } else {
      events.push(gate(t, pr, true, `No trigger: approve ${pr}`))
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'reviewer',
        target: pr,
        caption: `${pr} approved, nits capped`,
      })
    }
    t += 2
  })
  events.push({ t, kind: 'done', actor: 'reviewer', caption: 'Done: same rules for every PR' })
  return events
}

const misses = (tl: { events: SimEvent[] }) =>
  tl.events.filter((e) => e.kind === 'done' && e.caption?.includes(MISS)).length

export default defineScene({
  roles: { without: 'unwritten', with: 'charter' },
  measures: {
    misses,
    escalations: (tl) => tl.events.filter((e) => e.kind === 'gate-fail').length,
  },
  claims: [
    {
      says: 'a charter catches risky changes the unwritten reviewer approves',
      knobs: { risky: 10, strict: 0, injected: 5 },
      measure: 'misses',
      lane: 'without',
      is: 'more',
      than: 'with',
    },
    {
      says: 'a charter that is too strict makes owners wait on safe changes',
      knobs: { risky: 0, strict: 10, injected: 0 },
      measure: 'rework',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { risky: 0, strict: 0, injected: 0 } },
    },
    {
      says: 'risky changes escalate at the gate',
      knobs: { risky: 10, strict: 0, injected: 0 },
      measure: 'escalations',
      lane: 'with',
      is: 'more',
      than: 0,
    },
  ],
  presentation: {
    laneLabels: { unwritten: 'No written rules (without)', charter: 'Reviewer charter (with)' },
    failures: [
      { label: 'Show the failure case: charter too strict', knob: 'strict', value: 10 },
      { label: 'Show where it helps: many risky PRs', knob: 'risky', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: (t) => {
      const [x, y] = [misses(t.unwritten), misses(t.charter)]
      const waits = t.charter.metrics.rework
      const note = `Risky changes approved: ${x} without a charter, ${y} with one. Safe PRs held up: ${waits}.`
      if (x === 0) return `${note} No risky PR slipped through, so the charter was only overhead.`
      if (waits >= 3)
        return `${note} The charter is too strict: owners wait on safe PRs, so people will stop trusting its escalations.`
      return `${note} The charter escalated the risky changes and left the rest alone.`
    },
  },
  knobs: {
    risky: { label: 'Risky PRs (0 = none, 10 = many)', min: 0, max: 10, default: 4 },
    strict: {
      label: 'Charter strictness (0 = lenient, 10 = escalates freely)',
      min: 0,
      max: 10,
      default: 1,
    },
    injected: {
      label: 'Instructions hidden in PR text (0 = none, 10 = often)',
      min: 0,
      max: 10,
      default: 2,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${PRS} PRs; both lanes see the same draws`,
    'A PR is risky with chance 5% per risky point; the charter always escalates it',
    'Without rules, a risky PR is approved 40% of the time, and more often when PR text sways the reviewer (5% per injected point)',
    'Without rules, half the safe PRs collect nits that cost the author 1 rework',
    'The charter escalates a safe PR with chance 6% per strictness point; an owner waiting costs 1 rework and 2 cost',
  ],
  lanes: { unwritten, charter },
})
