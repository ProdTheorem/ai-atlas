// @vitest-environment jsdom
// #57: the concept page shows one step at a time, without spoilers, and ends on a Next card.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { App } from '../src/ui/App.tsx'
import { finishRun, next, shown, toEnd } from './stepper.ts'

afterEach(cleanup)
beforeEach(() => {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce'),
    media: q,
  })) as typeof window.matchMedia
})
const page = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )
const visibleH2 = () =>
  within(screen.getByRole('main'))
    .getAllByRole('heading', { level: 2 })
    .map((h) => (h.textContent ?? '').split(' (')[0])
const current = () =>
  screen.getByTestId('progress').querySelector('[aria-current="step"]')?.textContent

it('one step at a time: Hook → Predict → Watch → Result → Check → Next, with 5 dots', () => {
  page('/c/swarm-vs-single')
  expect(screen.getByTestId('progress').children.length).toBe(5)
  const seen: string[] = []
  for (let i = 0; i < 6; i++) {
    seen.push(current() ?? 'end')
    expect(visibleH2().length).toBeLessThanOrEqual(1)
    if (current() === 'Watch') finishRun()
    if (i < 5) next()
  }
  expect(seen).toEqual(['Hook', 'Predict', 'Watch', 'Result', 'Check', 'end'])
  expect(visibleH2()).toEqual(['Next'])
  expect(screen.queryByTestId('continue')).toBeNull()
})

it('no spoilers: takeaway and "The idea" only after Results; watchHint is the hint on Watch', () => {
  page('/c/swarm-vs-single')
  const takeaway = screen.getByText('Takeaway:')
  const idea = screen.getByText('The idea', { selector: 'summary' })
  const when = screen.getByText(/When to use/, { selector: 'summary' })
  const watchFor = screen.getByText(concepts.get('swarm-vs-single')!.watchHint!)
  expect([takeaway, idea, when, watchFor].some(shown)).toBe(false)
  next()
  fireEvent.click(screen.getByLabelText(/^About the same/)) // a pick auto-advances to Watch
  fireEvent.click(screen.getByTestId('lock-in'))
  expect(current()).toBe('Watch')
  expect(shown(watchFor)).toBe(true)
  expect(shown(takeaway)).toBe(false)
  const cont = screen.getByTestId('continue') as HTMLButtonElement
  expect(cont.disabled).toBe(true) // Continue opens when the run ends
  finishRun()
  fireEvent.keyDown(document.body, { key: 'Enter' }) // Enter continues
  expect(current()).toBe('Result')
  expect([takeaway, idea, when].every(shown)).toBe(true)
  expect(idea.closest('section')).toBe(when.closest('section')) // "When to use" sits with the explanation
})

it('seed, copy link, tick counter, scrubber and Run N seeds live in the Explore drawer on Result', () => {
  page('/c/semantic-cache')
  const drawer = screen.getByTestId('explore')
  expect(shown(drawer)).toBe(false)
  expect(drawer.querySelector('summary')!.textContent).toBe('Explore the model')
  for (const el of [
    screen.getByLabelText(/Run #/),
    screen.getByText('Copy link to this setup'),
    screen.getByText(/tick \d+\//),
    screen.getByLabelText('Playback progress'),
    screen.getByText(/Run 20 seeds/),
  ])
    expect(drawer.contains(el)).toBe(true)
  next()
  next()
  finishRun()
  next()
  expect(shown(drawer)).toBe(true)
  expect(drawer.hasAttribute('open')).toBe(false)
})

it('ends on a large Next card with a why line, and a secondary failure case', () => {
  page('/c/swarm-vs-single')
  toEnd()
  const card = screen.getByTestId('next-step').querySelector('a.next-card')!
  expect(shown(card)).toBe(true)
  expect(card.querySelector('span')!.textContent!.length).toBeGreaterThan(10)
  const failures = screen.getByRole('group', { name: 'Failure cases' })
  fireEvent.click(failures.querySelector('button')!)
  expect(current()).toBe('Predict')
})
