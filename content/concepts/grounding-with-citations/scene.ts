// Lesson: free-form answers vs answers grounded in retrieved documents whose citations are checked.
import { defineScene, type SimEvent, type Timeline } from '../../../src/core/scene.ts'
import { gate } from '../../../src/core/gate.ts'
import type { Rng } from '../../../src/core/rng.ts'

const ANSWERS = 6
const MAX_ATTEMPTS = 3
const FABRICATED_RATE = 0.4
const SHIPPED = 'ships with a bad quote'
// Fabrications are drawn first, so both lanes see the same bad answers whatever the knob.
const badOf = (rng: Rng) => Array.from({ length: ANSWERS }, () => rng.next() < FABRICATED_RATE)

function freeForm(rng: Rng): SimEvent[] {
  const a = 'model'
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: a, caption: 'model answers six questions freehand' },
  ]
  badOf(rng).forEach((bad, i) => {
    const out = `answer-${i + 1}`,
      t = i * 2
    events.push(
      {
        t,
        kind: 'work',
        actor: a,
        target: out,
        caption: `model writes ${out}`,
        metrics: { cost: 2 },
      },
      {
        t: t + 2,
        kind: 'done',
        actor: a,
        target: out,
        caption: bad ? `${out} ${SHIPPED}` : `${out} ships, and it is right`,
      },
    )
  })
  events.push({ t: ANSWERS * 2, kind: 'done', actor: a, caption: 'Done: nothing was traceable' })
  return events
}

function cited(rng: Rng, k: { checking: number }): SimEvent[] {
  const a = 'model'
  const catchRate = (k.checking / 10) * 0.95 // quote-match checks catch fabrications
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: a,
      caption: 'model cites documents for six answers',
    },
  ]
  let t = 0
  badOf(rng).forEach((initialBad, i) => {
    const out = `answer-${i + 1}`
    let bad = initialBad
    for (let attempt = 1; ; attempt++) {
      events.push({
        t,
        kind: 'work',
        actor: a,
        target: out,
        caption:
          attempt === 1 ? `model cites for ${out}` : `model re-retrieves ${out} (try ${attempt})`,
        metrics: { cost: 3, rework: attempt > 1 ? 1 : 0 },
      })
      t += 2
      const rejects = bad && k.checking > 0 && rng.next() < catchRate
      const last = attempt === MAX_ATTEMPTS
      const cost = { cost: k.checking > 0 ? 1 : 0, defectsCaught: rejects ? 1 : 0 }
      if (!rejects) {
        events.push(
          gate(
            t,
            out,
            true,
            k.checking === 0
              ? `Citation on ${out} not checked`
              : bad
                ? `Quote check passes ${out}; it is wrong`
                : `Quote check passes ${out}`,
            cost,
          ),
        )
        events.push({
          t: t + 1,
          kind: 'done',
          actor: a,
          target: out,
          caption: bad ? `${out} ${SHIPPED}` : `${out} ships, and it is right`,
        })
        t += 1
        break
      }
      events.push(gate(t, out, false, `Quote check fails ${out}: no match`, cost))
      t += 1
      bad = false // re-retrieval finds the real passage
      if (last) {
        events.push({
          t,
          kind: 'done',
          actor: a,
          target: out,
          caption: `${out} ships after ${MAX_ATTEMPTS} tries: capped`,
        })
        break
      }
    }
  })
  events.push({ t, kind: 'done', actor: a, caption: 'Done: every quote was traceable' })
  return events
}

const escaped = (tl: Timeline) => tl.events.filter((e) => e.caption?.endsWith(SHIPPED)).length

export default defineScene({
  roles: { without: 'freeForm', with: 'cited' },
  measures: {
    escaped,
  },
  claims: [
    {
      says: 'checked citations ship fewer bad quotes than freehand answers',
      knobs: { checking: 10 },
      measure: 'escaped',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'unchecked citations let more bad quotes ship than checked ones',
      knobs: { checking: 0 },
      measure: 'escaped',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { checking: 10 } },
    },
    {
      says: 'grounding with checks costs more than freehand',
      knobs: { checking: 7 },
      measure: 'cost',
      lane: 'without',
      is: 'less',
      than: 'with',
    },
  ],
  presentation: {
    laneLabels: { freeForm: 'Free-form (without)', cited: 'Grounded + cited (with)' },
    failures: [
      { label: 'Show the failure case: citations never checked', knob: 'checking', value: 0 },
    ],
    metrics: ['ticks', 'cost', 'rework', 'defectsCaught'],
    verdict: ({ freeForm: a, cited: b }) => {
      const [x, y] = [escaped(a), escaped(b)]
      const note = `Bad quotes shipped: ${x} freehand, ${y} with citations.`
      if (y >= x && x > 0)
        return `${note} Citations were present but barely checked: they add cost and false trust.`
      return x === 0
        ? `${note} Nothing was fabricated here; the citations were pure overhead.`
        : `${note} Checked citations pay for themselves.`
    },
  },
  knobs: {
    checking: {
      label: 'Citation checking (0 = never verified, 10 = every quote matched)',
      min: 0,
      max: 10,
      default: 7,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${ANSWERS} answers, each with a ${FABRICATED_RATE * 100}% chance of a fabricated or mismatched quote`,
    'Freehand: 2 cost per answer, no sources. Cited: 3 cost (retrieve + write), plus 1 per quote check',
    'Chance a check catches a bad quote = checking / 10 x 95%; at 0 no check runs',
    'In the cited lane a bad quote still carries a citation that looks real',
    `A failed check sends the answer back to re-retrieve; after ${MAX_ATTEMPTS} tries it ships anyway`,
    'Re-retrieval always finds the real passage',
  ],
  lanes: { freeForm, cited },
})
