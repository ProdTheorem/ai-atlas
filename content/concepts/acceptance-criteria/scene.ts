// M4 lesson: agent output with and without a Gate that checks acceptance criteria.
import { defineScene, type SimEvent, type Timeline } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const ITEMS = 6
const MAX_ATTEMPTS = 3
const DEFECT_RATE = 0.4
const WRITE_TICKS = 2,
  WRITE_COST = 2,
  CHECK_TICKS = 1,
  CHECK_COST = 1
const CATCH_BASE = 0.1,
  CATCH_PER_POINT = 0.09,
  CATCH_MAX = 0.95
const STRICT_FROM = 6,
  REJECT_PER_POINT = 0.1
const pct = (x: number) => `${Math.round(x * 100)}%`
const SHIPPED = 'ships with a defect'
// Defects are drawn first, so both lanes see the same defects whatever the knob.
const defectsOf = (rng: Rng) => Array.from({ length: ITEMS }, () => rng.next() < DEFECT_RATE)

function ungated(rng: Rng): SimEvent[] {
  const a = 'agent'
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: a, caption: 'agent ships six outputs unchecked' },
  ]
  defectsOf(rng).forEach((bad, i) => {
    const out = `output-${i + 1}`,
      t = i * WRITE_TICKS
    events.push(
      {
        t,
        kind: 'work',
        actor: a,
        target: out,
        caption: `agent writes ${out}`,
        metrics: { cost: WRITE_COST },
      },
      {
        t: t + WRITE_TICKS,
        kind: 'done',
        actor: a,
        target: out,
        caption: bad ? `${out} ${SHIPPED}` : `${out} ships, and it is fine`,
      },
    )
  })
  events.push({
    t: ITEMS * WRITE_TICKS,
    kind: 'done',
    actor: a,
    caption: 'Done: nothing was checked',
  })
  return events
}

function gated(rng: Rng, k: { strictness: number }): SimEvent[] {
  const a = 'agent'
  const catchRate = Math.min(CATCH_MAX, CATCH_BASE + CATCH_PER_POINT * k.strictness) // vague criteria miss most defects
  const falseReject = Math.max(0, k.strictness - STRICT_FROM) * REJECT_PER_POINT // over-strict criteria reject good work
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: a,
      caption: 'agent writes six outputs; a gate checks each',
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
        metrics: { cost: WRITE_COST, rework: attempt > 1 ? 1 : 0 },
      })
      t += WRITE_TICKS
      const rejects = bad ? rng.next() < catchRate : rng.next() < falseReject
      const last = attempt === MAX_ATTEMPTS
      const cost = { cost: CHECK_COST, defectsCaught: bad && rejects ? 1 : 0 }
      if (!rejects) {
        events.push(
          gate(
            t,
            out,
            true,
            bad ? `Gate passes ${out}; it ${SHIPPED}` : `Gate passes ${out}`,
            cost,
          ),
        )
        events.push({
          t: t + CHECK_TICKS,
          kind: 'done',
          actor: a,
          target: out,
          caption: bad ? `${out} ${SHIPPED}` : `${out} ships, and it is fine`,
        })
        t += CHECK_TICKS
        break
      }
      events.push(
        gate(
          t,
          out,
          false,
          bad ? `Gate fails ${out}: defect caught` : `Gate fails ${out}: nothing was wrong`,
          cost,
        ),
      )
      t += CHECK_TICKS
      bad = false // rework fixes the defect
      if (last) {
        events.push({
          t,
          kind: 'done',
          actor: a,
          target: out,
          caption: `${out} ships after ${MAX_ATTEMPTS} attempts: capped`,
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
    `Toy model, not a benchmark: ${ITEMS} outputs, each with a ${pct(DEFECT_RATE)} chance of a defect; writing takes ${WRITE_TICKS} ticks and costs ${WRITE_COST} units per write`,
    `A gate check takes ${CHECK_TICKS} tick and costs ${CHECK_COST} unit; a failed check sends the output back for a rework write (${WRITE_TICKS} ticks, ${WRITE_COST} units, counted as 1 rework)`,
    `Chance the gate catches a defect = ${pct(CATCH_BASE)} + ${pct(CATCH_PER_POINT)} per strictness point (max ${pct(CATCH_MAX)})`,
    `Above strictness ${STRICT_FROM}, the gate also rejects good outputs: ${pct(REJECT_PER_POINT)} more per point`,
    `After ${MAX_ATTEMPTS} attempts an output ships anyway (the rework loop is capped)`,
    'Rework always fixes the defect it was sent back for',
  ],
  lanes: { ungated, gated },
})
