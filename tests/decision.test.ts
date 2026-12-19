import { expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { decisionFor, splitWhen } from '../src/core/decision.ts'

it('every concept yields a decision card with a verdict, when-to-use and a key metric', () => {
  for (const c of concepts.values()) {
    const d = decisionFor(c, scenes.get(c.id))
    expect(d.verdict, c.id).toBe(c.takeaway)
    expect(d.when.length + d.whenNot.length, c.id).toBeGreaterThan(0)
    if (scenes.get(c.id)?.roles) expect(d.key, c.id).toBeDefined()
  }
})

it('a concept with missing fields gives a shorter card, not invented text', () => {
  const [c] = concepts.values()
  const d = decisionFor({ ...c, lesson: '', check: undefined, predict: undefined, sources: [] })
  expect(d).toMatchObject({ when: [], whenNot: [], watch: [], metrics: [], sources: [] })
  expect(d.key).toBeUndefined()
  expect(d.failure).toBeUndefined()
})

it('splits when-to-use text into for and against', () => {
  expect(splitWhen('Route mixed work. Do not route uniform work.')).toEqual({
    when: ['Route mixed work.'],
    whenNot: ['Do not route uniform work.'],
  })
})
