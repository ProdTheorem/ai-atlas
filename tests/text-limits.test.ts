// Plain-text budget for every lesson: hook one sentence, idea ≤ 60 words, captions ≤ 8 words.
import { describe, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { parseConcept } from '../src/core/schema.ts'
import { simulate } from '../src/core/scene.ts'

const words = (s: string) => s.trim().split(/\s+/).length
const sentences = (s: string) => s.trim().split(/(?<=[.!?])\s+(?=\S)/).length
const ideaOf = (lesson: string) =>
  lesson.match(/^# The idea\s*\n([\s\S]*?)(?=^# |$(?![\s\S]))/m)?.[1] ?? ''

describe.each([...concepts.values()].map((c) => [c.id, c] as const))('%s text', (id, c) => {
  it('has a hook, a watch hint and outcome choices', () => {
    expect(c.hook, 'hook').toBeTruthy()
    expect(c.watchHint, 'watchHint').toBeTruthy()
    expect(c.predict?.choices, 'predict.choices').toBeTruthy()
  })
  it('keeps the hook to one sentence, the idea to 60 words', () => {
    if (c.hook) expect(sentences(c.hook), 'hook sentences').toBe(1)
    if (c.hook) expect(words(c.hook), 'hook words').toBeLessThanOrEqual(30)
    if (c.watchHint) expect(words(c.watchHint), 'watchHint words').toBeLessThanOrEqual(30)
    const idea = ideaOf(c.lesson)
    expect(idea.length, 'idea section').toBeGreaterThan(0)
    expect(words(idea), 'idea words').toBeLessThanOrEqual(60)
  })
  it('keeps every caption to 8 words', () => {
    const scene = scenes.get(id)
    if (!scene) return
    const knobSets = [
      {},
      ...(scene.presentation?.failures ?? []).map((f) => ({ [f.knob]: f.value })),
    ]
    for (const k of knobSets)
      for (const seed of [1, 2, 3])
        for (const tl of Object.values(simulate(scene, seed, k)))
          for (const e of tl.events)
            expect(words(e.caption ?? ''), `caption "${e.caption}"`).toBeLessThanOrEqual(8)
  })
})

describe('choices schema', () => {
  const base = concepts.get('prompt-caching')!
  const { lesson: _l, ...meta } = base as typeof base & { lesson?: string }
  const bad = (choices: unknown) => () =>
    parseConcept({ ...meta, predict: { prompt: 'q?', choices } }, 'x')
  it('needs both lanes, at most one tie', () => {
    expect(
      bad([
        { text: 'a', lane: 'with' },
        { text: 'b', lane: 'with' },
      ]),
    ).toThrow()
    expect(
      bad([
        { text: 'a', lane: 'with' },
        { text: 'b', lane: 'without' },
      ]),
    ).not.toThrow()
  })
})
