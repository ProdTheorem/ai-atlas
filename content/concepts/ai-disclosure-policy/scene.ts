// Lesson: open contributions with no AI rules vs a policy that requires disclosure and a human who understands the change.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const PRS = 6
type K = { ai: number; sloppy: number; hidden: number }
// Draw first so both lanes receive the same contributions.
const draws = (rng: Rng, k: K) =>
  Array.from({ length: PRS }, () => ({
    ai: rng.next() < 0.1 * k.ai,
    sloppy: rng.next() < 0.1 * k.sloppy,
    hidden: rng.next() < 0.1 * k.hidden,
  }))

function nopolicy(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'maintainer', caption: 'maintainer takes every PR' },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const pr = `pr-${i + 1}`
    const slop = d.ai && d.sloppy
    events.push({
      t,
      kind: 'work',
      actor: 'maintainer',
      target: pr,
      caption: `maintainer reviews ${pr}`,
      metrics: { cost: slop ? 3 : 1 },
    })
    events.push({
      t: t + 1,
      kind: 'done',
      actor: 'maintainer',
      target: pr,
      caption: slop ? `${pr}: unexplained AI slop, rejected` : `${pr} reviewed`,
      metrics: slop ? { rework: 1 } : undefined,
    })
    t += 2
  })
  events.push({
    t,
    kind: 'done',
    actor: 'maintainer',
    caption: 'Done: reviewing everything yourself',
  })
  return events
}

function policy(rng: Rng, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'maintainer', caption: 'policy: disclose AI, understand code' },
  ]
  let t = 0
  draws(rng, k).forEach((d, i) => {
    const pr = `pr-${i + 1}`
    const slop = d.ai && d.sloppy
    t += 0
    if (slop && !d.hidden) {
      events.push(
        gate(t, pr, false, `Policy closes ${pr}: no disclosure`, { defectsCaught: 1, cost: 1 }),
      )
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'maintainer',
        target: pr,
        caption: `${pr} closed in a minute`,
      })
    } else {
      events.push({
        t,
        kind: 'work',
        actor: 'maintainer',
        target: pr,
        caption: `maintainer reviews ${pr}`,
        metrics: { cost: slop ? 3 : 1 },
      })
      events.push({
        t: t + 1,
        kind: 'done',
        actor: 'maintainer',
        target: pr,
        caption: slop ? `${pr}: hidden AI slop, rejected` : `${pr} reviewed`,
        metrics: slop ? { rework: 1 } : undefined,
      })
    }
    t += 2
  })
  events.push({ t, kind: 'done', actor: 'maintainer', caption: 'Done: honest slop closed early' })
  return events
}

export default defineScene({
  roles: { without: 'nopolicy', with: 'policy' },
  measures: {
    closedEarly: (tl) => tl.events.filter((e) => e.kind === 'gate-fail').length,
  },
  claims: [
    {
      says: 'a disclosure policy cuts maintainer review cost',
      knobs: { ai: 10, sloppy: 10, hidden: 0 },
      measure: 'cost',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'when contributors hide AI use, the policy saves nothing',
      knobs: { ai: 10, sloppy: 10, hidden: 10 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { ai: 10, sloppy: 10, hidden: 0 } },
    },
    {
      says: 'undisclosed PRs close at the gate',
      knobs: { ai: 10, sloppy: 10, hidden: 0 },
      measure: 'closedEarly',
      lane: 'with',
      is: 'more',
      than: 0,
    },
  ],
  presentation: {
    laneLabels: { nopolicy: 'No AI rules (without)', policy: 'Disclosure policy (with)' },
    failures: [
      { label: 'Show the failure case: AI use is hidden', knob: 'hidden', value: 10 },
      { label: 'Show where it helps: lots of AI slop', knob: 'sloppy', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: (t) => {
      const [x, y] = [t.nopolicy.metrics.cost, t.policy.metrics.cost]
      const closed = t.policy.metrics.defectsCaught
      const note = `Maintainer effort: ${x} without rules, ${y} with the policy. PRs closed at the gate: ${closed}.`
      if (closed === 0 && y >= x)
        return `${note} Nothing was closed: either no slop came in, or contributors hid their AI use. A policy relies on honesty.`
      return `${note} The policy moved the cost of unexplained AI work back onto the contributor.`
    },
  },
  knobs: {
    ai: { label: 'AI-assisted PRs (0 = none, 10 = most)', min: 0, max: 10, default: 5 },
    sloppy: { label: 'Unreviewed AI output (0 = careful, 10 = slop)', min: 0, max: 10, default: 5 },
    hidden: {
      label: 'Contributors who hide AI use (0 = none, 10 = all)',
      min: 0,
      max: 10,
      default: 1,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${PRS} PRs; both lanes see the same draws`,
    'A PR is AI-assisted with chance 10% per ai point, and unreviewed (slop) with chance 10% per sloppy point',
    'Reviewing slop costs the maintainer 3 and a rework; a normal PR costs 1',
    'Closing an undisclosed slop PR at the gate costs 1; hidden AI use slips past the policy',
    'Good AI-assisted PRs pass the policy like any other; the cost to honest contributors is not modelled',
  ],
  lanes: { nopolicy, policy },
})
