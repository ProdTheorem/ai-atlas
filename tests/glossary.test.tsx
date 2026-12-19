// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { glossary } from '../src/core/content.ts'
import { buildGlossary, splitTerms } from '../src/core/glossary.ts'
import { PICKER, recommendTrack } from '../src/core/tracks.ts'
import { GlossText } from '../src/ui/Term.tsx'

afterEach(cleanup)

it('glossary data loads, has the seed terms and rejects duplicates', () => {
  const names = glossary.map((e) => e.term)
  for (const t of ['handoff', 'eval', 'pass@k', 'orchestration', 'context'])
    expect(names).toContain(t)
  expect(() => buildGlossary('- {term: a, definition: x}\n- {term: A, definition: y}')).toThrow(
    /twice/,
  )
})

it('splitTerms matches whole words once, including pass@k', () => {
  const segs = splitTerms(
    'Run evals; pass@k beats one eval. Context matters, contexts too.',
    glossary,
  )
  expect(segs.filter((s) => s.entry).map((s) => s.text)).toEqual(['evals', 'pass@k', 'Context'])
})

it('a term shows its definition on focus and hides on Escape', () => {
  render(<GlossText text="Plan the handoff first." />)
  const word = screen.getByText('handoff')
  const tip = screen.getByRole('tooltip', { hidden: true })
  expect(tip.hidden).toBe(true)
  fireEvent.focus(word)
  expect(tip.hidden).toBe(false)
  expect(word.getAttribute('aria-describedby')).toBe(tip.id)
  fireEvent.keyDown(word, { key: 'Escape' })
  expect(tip.hidden).toBe(true)
})

it('"New to AI engineering?" recommends the First hour track whatever else is picked', () => {
  const i = PICKER[0].options.findIndex((o) => o.label === 'New to AI engineering?')
  expect(recommendTrack([i, 4, 4], ['agent-builder', 'first-hour'])).toBe('first-hour')
})
