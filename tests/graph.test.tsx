// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { concepts, paths, scenes } from '../src/core/content.ts'
import { buildGraph, neighbours, unknownPathIds } from '../src/core/graph.ts'
import { App } from '../src/ui/App.tsx'

afterEach(cleanup)
beforeEach(() => {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce'),
    media: q,
  })) as typeof window.matchMedia
}) // reduced motion: zoom jumps, no tween
const home = () =>
  render(
    <MemoryRouter>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )
const zoomIn = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
  fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
}

it('graph has every concept, edges from links, is deterministic, and the path ids exist', () => {
  const g = buildGraph(concepts)
  expect(g.nodes.map((n) => n.id).sort()).toEqual([...concepts.keys()].sort())
  expect(g.edges.length).toBeGreaterThan(0)
  expect(neighbours(g, 'serial-vs-parallel').has('swarm-vs-single')).toBe(true)
  expect(buildGraph(concepts)).toEqual(g)
  for (const n of g.nodes) expect(Number.isFinite(n.x) && Number.isFinite(n.y)).toBe(true)
  for (const p of paths) expect(unknownPathIds(p, concepts)).toEqual([])
})

it('AC-4: home shows all concepts, clicking a node opens its page', () => {
  home()
  zoomIn()
  for (const id of concepts.keys()) expect(screen.getByTestId(`node-${id}`)).toBeTruthy()
  expect(screen.getAllByTestId('edge').length).toBeGreaterThan(0)
  fireEvent.click(screen.getByTestId('node-serial-vs-parallel'))
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Serial vs parallel')
})

it('filters dim non-matching nodes, and the list view is a fallback', () => {
  home()
  zoomIn()
  fireEvent.click(screen.getByRole('button', { name: 'evaluation' }))
  expect(screen.getByRole('button', { name: 'evaluation' }).getAttribute('aria-pressed')).toBe(
    'true',
  ) // pressed state is exposed
  expect(screen.getByRole('button', { name: 'Clear filters' })).toBeTruthy()
  const off = screen.getByTestId('node-swarm-vs-single')
  expect(off.getAttribute('aria-hidden')).toBe('true')
  expect(off.getAttribute('tabindex')).toBe('-1')
  expect(off.querySelector('text')!.getAttribute('fill')).toBe('var(--muted)') // muted at full opacity: 6.5:1
  expect(screen.getByTestId('node-acceptance-criteria').getAttribute('aria-hidden')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'List view' }))
  expect(screen.getByTestId('concept-list').children.length).toBe(
    [...concepts.values()].filter((c) => c.category === 'evaluation').length,
  )
})
