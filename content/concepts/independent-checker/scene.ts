// Lesson: an executor that can edit its own criteria and verdict vs a locked, version-bound checker.
import { defineScene, type SimEvent, type Timeline } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const CHANGES = 6
const DEFECT_RATE = 0.4
const CATCH = 0.9
const SHIPPED = 'ships with a defect'
type K = { pressure: number; lateEdit: number; blindspot: number }
// Draws come first and in a fixed order, so both lanes face the same changes.
const draws = (rng: Rng) =>
  Array.from({ length: CHANGES }, () => ({
    bad: rng.next() < DEFECT_RATE,
    catch: rng.next(),
    pressure: rng.next(),
    late: rng.next(),
    lateBad: rng.next() < 0.5,
    lateCatch: rng.next(),
  }))

function run(rng: Rng, k: K, independent: boolean): SimEvent[] {
  const a = 'executor'
  const catchRate = CATCH * (1 - k.blindspot / 10)
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: a,
      caption: independent ? 'criteria and verdict are locked' : 'executor can edit criteria',
    },
  ]
  let t = 0
  draws(rng).forEach((d, i) => {
    const c = `change-${i + 1}`
    let bad = d.bad
    events.push({
      t: ++t,
      kind: 'work',
      actor: a,
      target: c,
      caption: `${c} written`,
      metrics: { cost: 2 },
    })
    const caught = bad && d.catch < catchRate
    let approved = true
    if (caught) {
      events.push(
        gate(++t, c, false, `${c} fails the check`, { cost: 1, defectsCaught: 1 }, 'checker'),
      )
      if (!independent && d.pressure < k.pressure / 10) {
        events.push({
          t: ++t,
          kind: 'work',
          actor: a,
          target: c,
          caption: `${c} criteria loosened by executor`,
        })
        events.push(gate(++t, c, true, `${c} approved on new criteria`, undefined, 'checker'))
      } else {
        if (independent && d.pressure < k.pressure / 10)
          events.push({
            t: ++t,
            kind: 'wait',
            actor: a,
            target: c,
            caption: `${c} criteria edit refused`,
          })
        events.push({
          t: ++t,
          kind: 'work',
          actor: a,
          target: c,
          caption: `${c} reworked`,
          metrics: { cost: 2, rework: 1 },
        })
        events.push(gate(++t, c, true, `${c} passes on v2`, { cost: 1 }, 'checker'))
        bad = false
        approved = false
      }
    } else {
      events.push(gate(++t, c, true, `${c} passes the check`, { cost: 1 }, 'checker'))
      approved = false
    }
    if (caught && approved) bad = true // approved only because the bar moved
    // After approval the executor may still touch the artifact.
    if (d.late < k.lateEdit / 10) {
      bad = bad || d.lateBad
      events.push({
        t: ++t,
        kind: 'work',
        actor: a,
        target: c,
        caption: `${c} edited after approval`,
      })
      if (independent) {
        events.push(
          gate(
            ++t,
            c,
            d.lateCatch >= catchRate || !d.lateBad,
            `${c} approval void: re-checked`,
            { cost: 1 },
            'checker',
          ),
        )
        if (d.lateBad && d.lateCatch < catchRate) {
          events.push({
            t: ++t,
            kind: 'work',
            actor: a,
            target: c,
            caption: `${c} reworked`,
            metrics: { cost: 2, rework: 1 },
          })
          bad = false
        }
      } else {
        events.push({
          t: ++t,
          kind: 'wait',
          actor: a,
          target: c,
          caption: `${c} old approval still stands`,
        })
      }
    }
    events.push({
      t: ++t,
      kind: 'done',
      actor: a,
      target: c,
      caption: bad ? `${c} ${SHIPPED}` : `${c} ships, and it is fine`,
    })
  })
  events.push({ t: t + 1, kind: 'done', actor: a, caption: 'Done: all changes shipped' })
  return events
}

const escaped = (tl: Timeline) => tl.events.filter((e) => e.caption?.endsWith(SHIPPED)).length

export default defineScene({
  roles: { without: 'selfApproved', with: 'independent' },
  measures: { escaped },
  claims: [
    {
      says: 'locked criteria and bound approvals ship fewer defects',
      knobs: { pressure: 6, lateEdit: 4, blindspot: 0 },
      measure: 'escaped',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'a checker with the same blind spot lets defects through',
      knobs: { pressure: 6, lateEdit: 4, blindspot: 10 },
      measure: 'escaped',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { pressure: 6, lateEdit: 4, blindspot: 0 } },
    },
    {
      says: 'the independent checker does more checks',
      knobs: { pressure: 6, lateEdit: 6, blindspot: 0 },
      measure: 'cost',
      lane: 'without',
      is: 'less',
      than: 'with',
    },
  ],
  presentation: {
    laneLabels: {
      selfApproved: 'Executor controls the check (without)',
      independent: 'Independent checker (with)',
    },
    failures: [
      {
        label: 'Show the failure case: checker shares the blind spot',
        knob: 'blindspot',
        value: 10,
      },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: ({ selfApproved: a, independent: b }) => {
      const [x, y] = [escaped(a), escaped(b)]
      const note = `Defects shipped: ${x} when the executor controls the check, ${y} with an independent checker.`
      if (y >= x && x > 0)
        return `${note} Separation is not enough if the checker misses what the executor misses.`
      return x === 0
        ? `${note} Nothing needed catching here; the separation was overhead.`
        : `${note} Locked criteria and version-bound approval pay for themselves.`
    },
  },
  knobs: {
    pressure: {
      label: 'Executor pressure to loosen the criteria (0-10)',
      min: 0,
      max: 10,
      default: 6,
    },
    lateEdit: {
      label: 'Chance of an edit after approval (0-10)',
      min: 0,
      max: 10,
      default: 4,
    },
    blindspot: {
      label: 'Checker shares the executor blind spot (0-10)',
      min: 0,
      max: 10,
      default: 0,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${CHANGES} changes, each with a ${DEFECT_RATE * 100}% chance of a defect`,
    `The checker catches ${CATCH * 100}% of defects, less as the shared blind spot grows`,
    'Without separation, a caught change may get its criteria loosened by the executor, and the change is then approved',
    'Without version binding, an edit after approval ships under the old approval',
    'An edit after approval has a 50% chance of adding a defect',
    'With separation, criteria and verdict are read-only to the executor and an edit voids the approval',
  ],
  lanes: {
    selfApproved: (rng, k) => run(rng, k as K, false),
    independent: (rng, k) => run(rng, k as K, true),
  },
})
