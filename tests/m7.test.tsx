// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { reviewDue } from '../src/core/review.ts'
import { App } from '../src/ui/App.tsx'
import { toWatch } from './stepper.ts'

afterEach(cleanup)
const page = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )

it('review due: flagged after 6 months, not before', () => {
  const now = new Date('2026-12-16T00:00:00Z')
  expect(reviewDue('2026-06-16', now)).toBe(false)
  expect(reviewDue('2026-06-15', now)).toBe(true)
  expect(reviewDue('2026-12-15', now)).toBe(false)
})

it('a concept page does not play until Start is pressed, and a knob change returns to a paused start', async () => {
  window.matchMedia = ((q: string) => ({ matches: false, media: q })) as typeof window.matchMedia // motion allowed
  page('/c/swarm-vs-single')
  toWatch()
  expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy()
  await new Promise((r) => setTimeout(r, 800)) // longer than one tick
  expect(screen.getByText(/tick 0\//)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Start' }))
  expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy()
  const knob = screen
    .getAllByRole('slider', { hidden: true })
    .find((s) => s.dataset.testid !== 'timeline')!
  fireEvent.change(knob, { target: { value: '4' } })
  expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy()
})

it('keyboard: graph nodes are focusable and open with Enter', () => {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce'),
    media: q,
  })) as typeof window.matchMedia
  page('/')
  fireEvent.keyDown(screen.getByTestId('graph'), { key: '+' })
  fireEvent.keyDown(screen.getByTestId('graph'), { key: '+' }) // zoom in by keyboard to reveal concepts
  const node = screen.getByTestId('node-acceptance-criteria')
  expect(node.getAttribute('tabindex')).toBe('0')
  fireEvent.keyDown(node, { key: 'Enter' })
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Acceptance criteria as a gate',
  )
})
