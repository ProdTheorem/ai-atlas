// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { App } from '../src/ui/App.tsx'
import { entrance } from '../src/ui/motion.ts'
import { lessonKey } from '../src/ui/keys.ts'
import { growOrder, Reveal } from '../src/ui/Reveal.tsx'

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

it('reveal: bars grow winner last; a wrong pick slides, a right pick gets a check', () => {
  reduce(true)
  const rows = [
    { id: 'a', label: 'A', value: 3 },
    { id: 'b', label: 'B', value: 5 },
  ]
  expect(growOrder(rows, 'a')).toEqual(['b', 'a'])
  const { unmount } = render(<Reveal rows={rows} winner="a" guess="b" metricName="cost" />)
  const box = screen.getByTestId('prediction-row')
  expect(box.dataset.outcome).toBe('wrong')
  expect(box.style.getPropertyValue('--from')).toBe('1')
  expect(box.style.getPropertyValue('--to')).toBe('0')
  expect(screen.queryByTestId('reveal-check')).toBeNull()
  unmount()
  render(<Reveal rows={rows} winner="b" guess="b" metricName="cost" />)
  expect(screen.getByTestId('prediction-row').dataset.outcome).toBe('right')
  expect(screen.getByTestId('reveal-check')).toBeTruthy()
  expect(screen.getByTestId('reveal-b').textContent).toContain('5') // reduced motion: final number at once
})

it('playback: dragging the timeline seeks and pauses', () => {
  reduce(true)
  const sid = [...scenes.keys()][0]
  render(
    <MemoryRouter initialEntries={[`/c/${sid}`]}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )
  const t = screen.getByTestId('timeline') as HTMLInputElement
  expect(t.value).toBe('-1')
  fireEvent.change(t, { target: { value: '2' } })
  expect(t.value).toBe('2')
  expect(screen.getByTestId('status').textContent).toMatch(/Paused|Finished/)
  expect(Number(t.style.getPropertyValue('--p'))).toBeGreaterThan(0)
})

it('lesson keys: arrows step, N opens the next lesson, typing places are ignored', () => {
  const ev = (key: string, target: EventTarget | null = document.body, mod = {}) =>
    lessonKey({
      key,
      target,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      defaultPrevented: false,
      ...mod,
    })
  expect(ev('ArrowRight')).toBe('forward')
  expect(ev('ArrowLeft')).toBe('back')
  expect(ev('N')).toBe('next-lesson')
  expect(ev('n', document.body, { metaKey: true })).toBeNull()
  expect(ev('n', document.createElement('input'))).toBeNull()
  expect(ev('x')).toBeNull()
})

it('arrow keys move the stepper; N goes to the next lesson', () => {
  reduce(true)
  open(null)
  const h1 = screen.getByRole('heading', { level: 1 }).textContent
  const bar = screen.getByTestId('progress')
  const p0 = bar.style.getPropertyValue('--p')
  fireEvent.keyDown(window, { key: 'ArrowRight' })
  expect(bar.style.getPropertyValue('--p')).not.toBe(p0)
  fireEvent.keyDown(window, { key: 'ArrowLeft' })
  expect(bar.style.getPropertyValue('--p')).toBe(p0)
  fireEvent.keyDown(window, { key: 'n' })
  expect(screen.queryByRole('heading', { level: 1 })?.textContent).not.toBe(h1)
})

it('hovering a star shows its one-line hook', () => {
  reduce(true)
  render(
    <MemoryRouter>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )
  fireEvent.keyDown(screen.getByTestId('graph'), { key: '+' })
  fireEvent.keyDown(screen.getByTestId('graph'), { key: '+' })
  expect(screen.queryByTestId('star-peek')).toBeNull()
  fireEvent.mouseEnter(screen.getByTestId('node-acceptance-criteria'))
  const c = concepts.get('acceptance-criteria')!
  expect(screen.getByTestId('star-peek').textContent).toContain(c.hook ?? c.takeaway)
})

it('filter popover closes on outside click and on Escape, returning focus', () => {
  reduce(true)
  render(
    <MemoryRouter>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )
  const f = screen.getByTestId('filter') as HTMLDetailsElement
  f.open = true
  fireEvent.mouseDown(f.querySelector('button')!) // inside: stays open
  expect(f.open).toBe(true)
  fireEvent.mouseDown(document.body)
  expect(f.open).toBe(false)
  f.open = true
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(f.open).toBe(false)
  expect(document.activeElement).toBe(f.querySelector('summary'))
})
