// M4 lesson: agent output with and without a Gate that checks acceptance criteria.
import { defineScene, type SimEvent, type Timeline } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const ITEMS = 6
const MAX_ATTEMPTS = 3
const DEFECT_RATE = 0.4
const SHIPPED = 'ships with a defect'
// Defects are drawn first, so both lanes see the same defects whatever the knob.
const defectsOf = (rng: Rng) => Array.from({ length: ITEMS }, () => rng.next() < DEFECT_RATE)

function ungated(rng: Rng): SimEvent[] {
  const a = 'agent'
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: a, caption: 'agent produces six outputs and ships each as is' },
  ]
  defectsOf(rng).forEach((bad, i) => {
    const out = `output-${i + 1}`,
      t = i * 2
    events.push(
      {
        t,
        kind: 'work',
        actor: a,
        target: out,
        caption: `agent writes ${out}`,
        metrics: { cost: 2 },
      },
      {
        t: t + 2,
        kind: 'done',
        actor: a,
        target: out,
        caption: bad ? `${out} ${SHIPPED}` : `${out} ships, and it is fine`,
      },
    )
  })
  events.push({ t: ITEMS * 2, kind: 'done', actor: a, caption: 'Done: nothing was checked' })
  return events
}

function gated(rng: Rng, k: { strictness: number }): SimEvent[] {
  const a = 'agent'
  const catchRate = Math.min(0.95, 0.1 + 0.09 * k.strictness) // vague criteria miss most defects
  const falseReject = Math.max(0, k.strictness - 6) * 0.1 // over-strict criteria reject good work
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: a,
      caption: 'agent produces six outputs; a gate checks each against the criteria',
    },
  ]
  let t = 0
  defectsOf(rng).forEach((initialBad, i) => {
    const out = `output-${i + 1}`
    let bad = initialBad
    for (let attempt = 1; ; attempt++) {
      events.push({
        t,
        kind: 'work',
        actor: a,
        target: out,
        caption:
          attempt === 1 ? `agent writes ${out}` : `agent reworks ${out} (attempt ${attempt})`,
        metrics: { cost: 2, rework: attempt > 1 ? 1 : 0 },
      })
      t += 2
      const rejects = bad ? rng.next() < catchRate : rng.next() < falseReject
      const last = attempt === MAX_ATTEMPTS
      const cost = { cost: 1, defectsCaught: bad && rejects ? 1 : 0 }
      if (!rejects) {
        events.push(
          gate(
            t,
            out,
            true,
            bad
              ? `Gate passes ${out}, but it ${SHIPPED}: the criteria missed it`
              : `Gate passes ${out}`,
            cost,
          ),
        )
        events.push({
          t: t + 1,
          kind: 'done',
          actor: a,
          target: out,
          caption: bad ? `${out} ${SHIPPED}` : `${out} ships, and it is fine`,
        })
        t += 1
        break
      }
      events.push(
        gate(
          t,
          out,
          false,
          bad
            ? `Gate fails ${out}: defect caught`
            : `Gate fails ${out}: nothing is wrong, the criteria are too strict`,
          cost,
        ),
      )
      t += 1
      bad = false // rework fixes the defect
      if (last) {
        events.push({
          t,
          kind: 'done',
          actor: a,
          target: out,
          caption: `${out} ships after ${MAX_ATTEMPTS} attempts: the loop was capped`,
        })
        break
      }
    }
  })
  events.push({ t, kind: 'done', actor: a, caption: 'Done: every output was checked' })
  return events
}

const escaped = (tl: Timeline) => tl.events.filter((e) => e.caption?.endsWith(SHIPPED)).length

export default defineScene({
  roles: { without: 'ungated', with: 'gated' },
  measures: {
    escaped,
  },
  claims: [
    {
      says: 'vague criteria let more defects ship than mid-strict ones',
      knobs: { strictness: 0 },
      measure: 'escaped',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { strictness: 7 } },
    },
    {
      says: 'very strict criteria cause more rework',
      knobs: { strictness: 10 },
      measure: 'rework',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { strictness: 6 } },
    },
    {
      says: 'the gate costs extra',
      knobs: { strictness: 7 },
      measure: 'cost',
      lane: 'without',
      is: 'less',
      than: 'with',
    },
  ],
  presentation: {
    laneLabels: { ungated: 'No gate (without)', gated: 'Gated (with)' },
    failures: [
      { label: 'Show the failure case: vague criteria', knob: 'strictness', value: 0 },
      { label: 'Show the failure case: over-strict criteria', knob: 'strictness', value: 10 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: ({ ungated: a, gated: b }) => {
      const [x, y] = [escaped(a), escaped(b)]
      const note = `Defects shipped: ${x} without the gate, ${y} with it.`
      if (b.metrics.rework >= 5)
        return `${note} The gate is over-strict: heavy rework, little extra quality.`
      if (y >= x && x > 0)
        return `${note} The criteria are too vague: the gate adds cost but lets defects through.`
      return x === 0
        ? `${note} Nothing needed catching here; the gate was pure overhead.`
        : `${note} The gate pays for itself.`
    },
  },
  knobs: {
    strictness: {
      label: 'Criteria strictness (0 = vague, 10 = very strict)',
      min: 0,
      max: 10,
      default: 5,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${ITEMS} outputs, each with a ${DEFECT_RATE * 100}% chance of a defect, 2 ticks and 1 cost per tick to write`,
    'A gate check costs 1 tick and 1 unit; a failed check sends the output back for 2 ticks and 2 units of rework',
    'Chance the gate catches a defect = 10% + 9% per strictness point (max 95%)',
    'Above strictness 6, the gate also rejects good outputs: 10% more per point',
    `After ${MAX_ATTEMPTS} attempts an output ships anyway (the rework loop is capped)`,
    'Rework always fixes the defect it was sent back for',
  ],
  lanes: { ungated, gated },
})
