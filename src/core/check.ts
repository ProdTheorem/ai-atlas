// Pure: turns a lesson's self-graded Check into a 3-way choice with feedback. The lesson has one
// right answer; the wrong ones are the Check answers of other lessons (same area first), so no
// lesson content has to change. Deterministic per lesson, so the order is stable between visits.

export type CheckPoolItem = { id: string; category: string; answer: string }
export type CheckChoice = { text: string; right: boolean; why?: string }
export type OwnWrong = { text: string; why: string }

const hash = (s: string) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7)

/** The right answer plus up to `wrong` look-alikes, shuffled the same way every time. Empty if no distractor exists. */
export function checkChoices(
  id: string,
  category: string,
  answer: string,
  pool: readonly CheckPoolItem[],
  wrong = 2,
  own?: readonly OwnWrong[],
): CheckChoice[] {
  if (own?.length)
    return [
      { text: answer, right: true },
      ...own.map((o) => ({ text: o.text, right: false, why: o.why })),
    ]
      .map((c) => ({ c, k: hash(id + c.text) }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.c)
  const seen = new Set([answer])
  const others = pool
    .filter((p) => p.id !== id && !seen.has(p.answer) && seen.add(p.answer))
    .sort(
      (a, b) =>
        Number(b.category === category) - Number(a.category === category) ||
        hash(id + a.id) - hash(id + b.id),
    )
    .slice(0, wrong)
  if (!others.length) return []
  return [{ text: answer, right: true }, ...others.map((o) => ({ text: o.answer, right: false }))]
    .map((c) => ({ c, k: hash(id + c.text) }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.c)
}

/** Score one pick: whether it was right and the feedback line. */
export function scoreCheck(choices: readonly CheckChoice[], picked: number) {
  const right = choices[picked]?.right === true
  const why = choices[picked]?.why
  return {
    right,
    feedback: right ? 'Right.' : `Not quite. ${why ?? 'The right answer is highlighted.'}`,
  }
}
