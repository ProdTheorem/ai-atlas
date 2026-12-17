// Lesson: a small draft model proposes tokens and the large model verifies them in one pass. Same output, faster, unless drafts get rejected.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'

const TOKENS = 12
const LARGE = 4 // ticks for one large-model pass
const DRAFT = 1 // ticks for one draft token
type K = { draftLen: number; accept: number }

function plain(): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'large', caption: 'large model writes one token at a time' },
  ]
  for (let i = 0; i < TOKENS; i++) {
    events.push({
      t: i * LARGE,
      kind: 'work',
      actor: 'large',
      target: `token-${i + 1}`,
      caption: `large pass writes token ${i + 1}`,
      metrics: { cost: LARGE },
    })
  }
  events.push({
    t: TOKENS * LARGE,
    kind: 'done',
    actor: 'large',
    caption: `Done: ${TOKENS} tokens`,
    metrics: { quality: TOKENS },
  })
  return events
}

function speculative(rng: { next(): number }, k: K): SimEvent[] {
  const events: SimEvent[] = [
    { t: 0, kind: 'spawn', actor: 'draft', caption: 'small draft model proposes tokens' },
    { t: 0, kind: 'spawn', actor: 'large', caption: 'large model verifies them' },
  ]
  let t = 0
  let done = 0
  let round = 0
  while (done < TOKENS) {
    round++
    const len = Math.min(k.draftLen, TOKENS - done)
    let accepted = 0
    while (accepted < len && rng.next() < k.accept / 10) accepted++
    events.push({
      t,
      kind: 'work',
      actor: 'draft',
      target: `round-${round}`,
      caption: `draft proposes ${len} tokens`,
      metrics: { cost: len * DRAFT },
    })
    t += len * DRAFT
    events.push({
      t,
      kind: 'gate-pass',
      actor: 'large',
      target: `round-${round}`,
      caption:
        accepted === len ? `verify: all ${len} accepted` : `verify: ${accepted} accepted, 1 fixed`,
      metrics: { cost: LARGE + len },
    })
    t += LARGE
    done = Math.min(TOKENS, done + accepted + (accepted === len ? 0 : 1))
  }
  events.push({
    t,
    kind: 'done',
    actor: 'large',
    caption: `Done: same ${TOKENS} tokens, ${round} verify passes`,
    metrics: { quality: TOKENS },
  })
  return events
}

export default defineScene({
  roles: { without: 'plain', with: 'speculative' },
  claims: [
    {
      says: 'with good drafts the output arrives sooner',
      knobs: { draftLen: 4, accept: 8 },
      measure: 'ticks',
      lane: 'with',
      is: 'less',
      than: 'without',
    },
    {
      says: 'the answer is the same, so quality is equal',
      knobs: { draftLen: 4, accept: 8 },
      measure: 'quality',
      lane: 'with',
      is: 'equal',
      than: 'without',
      eachSeed: true,
    },
    {
      says: 'with bad drafts it is slower than plain decoding',
      knobs: { draftLen: 6, accept: 1 },
      measure: 'ticks',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
    {
      says: 'with bad drafts it also costs more compute',
      knobs: { draftLen: 6, accept: 1 },
      measure: 'cost',
      lane: 'with',
      is: 'more',
      than: 'without',
    },
  ],
  presentation: {
    laneLabels: { plain: 'Large model alone (without)', speculative: 'Draft + verify (with)' },
    failures: [{ label: 'Show the failure case: drafts rejected', knob: 'accept', value: 1 }],
    metrics: ['ticks', 'cost', 'quality'],
    verdict: ({ plain: a, speculative: b }) =>
      b.metrics.ticks < a.metrics.ticks
        ? `Same answer in ${b.metrics.ticks} ticks instead of ${a.metrics.ticks}: the large model checks many drafted tokens per pass.`
        : `No speed-up: ${b.metrics.ticks} ticks against ${a.metrics.ticks}. Rejected drafts are wasted work.`,
  },
  knobs: {
    draftLen: { label: 'Tokens drafted per round', min: 1, max: 8, default: 4 },
    accept: {
      label: 'Chance the large model accepts a draft token (out of 10)',
      min: 0,
      max: 10,
      default: 8,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${TOKENS} tokens; one large-model pass takes ${LARGE} ticks and one draft token takes ${DRAFT}`,
    'Verifying a whole draft takes one large pass, however long the draft is',
    'Tokens are accepted in order until the first miss; the large model then supplies that token itself, so every round yields at least 1',
    'Verification is exact, so the output is identical to the large model alone (quality is equal by construction)',
    'Cost counts compute: draft tokens, plus 1 extra unit per drafted token checked in a large pass',
  ],
  lanes: { plain, speculative },
})
