// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { toWatch, finishRun } from './stepper.ts'
import { App } from '../src/ui/App.tsx'
import { zoomAt } from '../src/ui/Constellation.tsx'
import { sceneLabel } from '../src/ui/renderers/renderer.ts'

afterEach(cleanup)
beforeEach(() => {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce'),
    media: q,
  })) as typeof window.matchMedia
})
const page = (url = '/') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )
const zoomIn = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
  fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
}
const touch = (el: Element, id = 1, x = 0, y = 0) => {
  const ev = { pointerId: id, pointerType: 'touch', clientX: x, clientY: y }
  fireEvent.pointerDown(el, ev)
  fireEvent.pointerUp(el, ev)
}

it('search finds a concept on the map, flies to it and previews it', () => {
  page()
  fireEvent.change(screen.getByTestId('map-find'), { target: { value: 'acceptance' } })
  fireEvent.click(screen.getByTestId('find-acceptance-criteria'))
  expect(screen.getByTestId('graph').getAttribute('data-zoom')).toBe('detail')
  expect(screen.getByTestId('star-peek').textContent).toContain('Acceptance criteria')
  fireEvent.change(screen.getByTestId('map-find'), { target: { value: 'zzzz-nothing' } })
  expect(screen.getByTestId('map-find-results').textContent).toContain('No concept matches')
})

it('touch: first tap previews a star, second tap opens it', () => {
  page()
  zoomIn()
  const node = screen.getByTestId('node-acceptance-criteria')
  touch(node)
  fireEvent.click(node)
  expect(screen.queryByTestId('peek-open')).toBeTruthy()
  expect(screen.queryByRole('heading', { level: 1 })?.textContent).not.toBe(
    'Acceptance criteria as a gate',
  )
  touch(node)
  fireEvent.click(node)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Acceptance criteria as a gate',
  )
})

it('a drag pans the map instead of opening the star under the finger', () => {
  page()
  zoomIn()
  const svg = screen.getByTestId('graph')
  const node = screen.getByTestId('node-acceptance-criteria')
  const before = svg.getAttribute('viewBox')
  svg.getBoundingClientRect = () => ({
    left: 0,
    top: 0,
    width: 400,
    height: 300,
    right: 400,
    bottom: 300,
    x: 0,
    y: 0,
    toJSON() {},
  })
  const id = { pointerId: 1, pointerType: 'touch' }
  fireEvent.pointerDown(node, { ...id, clientX: 100, clientY: 100 })
  fireEvent.pointerMove(svg, { ...id, clientX: 160, clientY: 130 })
  fireEvent.pointerUp(svg, { ...id, clientX: 160, clientY: 130 })
  fireEvent.click(node)
  expect(svg.getAttribute('viewBox')).not.toBe(before)
  expect(screen.queryByTestId('peek-open')).toBeNull()
})

it('pinch maths keeps the point under the fingers still', () => {
  const c = { x: 500, y: 400, k: 1 }
  const z = zoomAt(c, 0.5, 0.5, 2, 1000, 800)
  expect(z).toEqual({ x: 500, y: 400, k: 2 })
  expect(zoomAt(c, 0, 0, 2, 1000, 800).x).toBeLessThan(500)
  expect(zoomAt(c, 0.5, 0.5, 99, 1000, 800).k).toBe(4)
})

it('scene label lists every actor status, not only the caption', () => {
  const label = sceneLabel({
    step: 0,
    t: 0,
    caption: 'Planner hands off.',
    arrows: [],
    metrics: {} as never,
    actors: [{ id: 'agent-1', kind: 'agent', status: 'working' }],
  })
  expect(label).toContain('Planner hands off.')
  expect(label).toContain('agent 1: working')
})

it('one live region: silent while playing, one message per manual step', () => {
  const id = [...concepts.keys()][0]
  page(`/c/${id}`)
  toWatch()
  expect(document.querySelectorAll('[aria-live]').length).toBe(1)
  const live = screen.getByTestId('live')
  expect(live.textContent).toBe('')
  fireEvent.click(screen.getByRole('button', { name: 'Step forward' }))
  expect(live.textContent).toMatch(/^Step 0 of/)
  finishRun()
  expect(live.textContent).toMatch(/^Finished\./)
})
