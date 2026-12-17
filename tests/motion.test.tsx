// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { App } from '../src/ui/App.tsx'
import { entrance } from '../src/ui/motion.ts'

afterEach(cleanup)
const reduce = (on: boolean) =>
  (window.matchMedia = ((q: string) => ({
    matches: on && q.includes('reduce'),
    media: q,
  })) as typeof window.matchMedia)
const id = [...concepts.keys()][0]
const open = (state: unknown) =>
  render(
    <MemoryRouter initialEntries={[{ pathname: `/c/${id}`, state }]}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )
const lesson = () => screen.getByRole('main')

it('entrance: zoom from a star, fade with reduced motion, none without a star', () => {
  expect(entrance({ x: 1, y: 2 }, false)).toBe('zoom-in')
  expect(entrance({ x: 1, y: 2 }, true)).toBe('fade-in')
  expect(entrance(undefined, false)).toBeUndefined()
})

it('a lesson opened from a star grows out of the star position', () => {
  reduce(false)
  open({ map: '/', from: { x: 120, y: 80 } })
  expect(lesson().dataset.entrance).toBe('zoom-in')
  expect(lesson().style.getPropertyValue('--ox')).toBe('120px')
})

it('reduced motion fades; a direct URL has no entrance', () => {
  reduce(true)
  open({ map: '/', from: { x: 120, y: 80 } })
  expect(lesson().dataset.entrance).toBe('fade-in')
  cleanup()
  open(null)
  expect(lesson().dataset.entrance).toBeUndefined()
})

it('stepper: the progress bar fills and Back slides the step in from the other side', () => {
  reduce(false)
  open(null)
  const bar = screen.getByTestId('progress')
  const p0 = Number(bar.style.getPropertyValue('--p'))
  const article = bar.closest('article')!
  expect(article.dataset.dir).toBe('fwd')
  fireEvent.click(screen.getByTestId('continue'))
  expect(Number(bar.style.getPropertyValue('--p'))).toBeGreaterThan(p0)
  fireEvent.click(screen.getByText('Back'))
  expect(article.dataset.dir).toBe('back')
  expect(Number(bar.style.getPropertyValue('--p'))).toBe(p0)
})
