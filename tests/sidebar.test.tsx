// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { CATEGORIES } from '../src/core/schema.ts'
import { App } from '../src/ui/App.tsx'

afterEach(cleanup)
beforeEach(() => {
  localStorage.clear()
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce'),
    media: q,
  })) as typeof window.matchMedia
})
const at = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )
const sidebar = () => screen.getByRole('complementary', { name: 'Sidebar' })
const first = [...concepts.values()][0]

it('shows search and the four sections on every page', () => {
  for (const url of ['/', '/paths', '/areas', '/models', `/c/${first.id}`]) {
    at(url)
    const side = within(sidebar())
    expect(side.getByRole('searchbox', { name: 'Search concepts' })).toBeTruthy()
    for (const name of ['Map', 'Paths', 'Areas', 'Choosing a model'])
      expect(side.getByRole('link', { name })).toBeTruthy()
    cleanup()
  }
})

it('search filters concept titles, and / or Cmd+K focuses it', () => {
  at('/')
  const box = screen.getByRole('searchbox', { name: 'Search concepts' })
  fireEvent.keyDown(window, { key: 'k', metaKey: true })
  expect(document.activeElement).toBe(box)
  ;(box as HTMLInputElement).blur()
  fireEvent.keyDown(window, { key: '/' })
  expect(document.activeElement).toBe(box)
  fireEvent.change(box, { target: { value: first.title.slice(0, 6) } })
  const hits = within(screen.getByRole('list', { name: 'Search results' })).getAllByRole('link')
  expect(hits.map((h) => h.textContent)).toContain(first.title)
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(screen.getByRole('heading', { level: 1 })).toBeTruthy()
  expect(screen.getByRole('navigation', { name: 'You are here' })).toBeTruthy()
})

it('the map page shows only the graph; paths live on their own route', () => {
  at('/')
  expect(screen.getByTestId('graph')).toBeTruthy()
  expect(screen.queryByRole('list', { name: 'Start here' })).toBeNull()
  cleanup()
  at('/paths')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Paths')
  expect(screen.queryByTestId('graph')).toBeNull()
})

it('areas are a tree with counts, and clicking one flies the map to it', () => {
  at('/areas')
  const tree = screen.getByRole('list', { name: 'Areas' })
  for (const c of CATEGORIES) {
    const n = [...concepts.values()].filter((x) => x.category === c).length
    expect(within(tree).getByTestId(`side-area-${c}`).textContent).toMatch(new RegExp(`· 0/${n}$`))
  }
  const area = first.category
  fireEvent.click(within(tree).getByTestId(`side-area-${area}`))
  expect(screen.getByTestId('graph').getAttribute('data-zoom')).toBe('detail')
  expect(screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent).toContain(
    area[0].toUpperCase() + area.slice(1),
  )
})

it('on a concept page it shows area › concept and folds away', () => {
  at(`/c/${first.id}`)
  const here = screen.getByRole('navigation', { name: 'You are here' })
  expect(here.textContent).toContain(first.title)
  fireEvent.click(screen.getByRole('button', { name: 'Hide sidebar' }))
  expect(sidebar().hasAttribute('data-folded')).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Show sidebar' }))
  expect(sidebar().hasAttribute('data-folded')).toBe(false)
  expect(screen.getByRole('button', { name: 'Open menu' })).toBeTruthy() // narrow-screen menu
})
