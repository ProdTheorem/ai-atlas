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

const SECTIONS = {
  Learn: ['Tracks'],
  Explore: ['Map', 'People & repos', 'Areas'],
  Reference: ['Choosing a model'],
  You: ['Your progress'],
}

it('shows search on top, then Learn / Explore / Reference / You on every page; no Paths or goal items', () => {
  for (const url of ['/', '/tracks', '/areas', '/models', '/progress', `/c/${first.id}`]) {
    at(url)
    const side = within(sidebar())
    const box = side.getByRole('searchbox', { name: 'Search concepts' })
    const groups = Object.entries(SECTIONS).map(([label, names]) => {
      const g = side.getByRole('group', { name: label })
      for (const name of names) expect(within(g).getByRole('link', { name })).toBeTruthy()
      return g
    })
    // Search first, then the sections in order.
    for (const [a, b] of [[box, groups[0]], ...groups.slice(1).map((g, i) => [groups[i], g])])
      expect(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(side.queryByRole('link', { name: 'Paths' })).toBeNull()
    expect(side.queryByRole('group', { name: 'Start from a goal' })).toBeNull()
    expect(side.queryByText('Start from a goal')).toBeNull()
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

it('the map page shows only the graph; the old /paths route redirects to Tracks', () => {
  at('/')
  expect(screen.getByTestId('graph')).toBeTruthy()
  expect(screen.queryByRole('list', { name: 'Start here' })).toBeNull()
  cleanup()
  at('/paths')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Tracks')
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

it('is open by default on the map and every page, with Continue first (once a lesson is done), then Tracks, Map, People, Areas', () => {
  localStorage.setItem(
    'atlas.progress',
    JSON.stringify({ v: 1, done: { [first.id]: '2026-01-01' }, right: [] }),
  )
  for (const url of ['/', '/tracks', `/c/${first.id}`]) {
    at(url)
    expect(sidebar().hasAttribute('data-folded')).toBe(false)
    const side = within(sidebar())
    const cont = side.getByTestId('side-continue')
    expect(cont.textContent).toMatch(/^Continue/)
    const order = [
      cont,
      side.getByRole('link', { name: 'Tracks' }),
      side.getByRole('link', { name: 'Map' }),
      side.getByTestId('side-people'),
      side.getByRole('list', { name: 'Areas' }),
      side.getByRole('link', { name: 'Choosing a model' }),
      side.getByTestId('side-progress'),
    ]
    order
      .slice(1)
      .forEach((el, i) =>
        expect(
          order[i].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy(),
      )
    cleanup()
  }
})

it('only the current area is expanded, and the theme switcher lives in the footer settings', () => {
  at(`/c/${first.id}`)
  const open = sidebar().querySelectorAll('.side-tree details[open]')
  expect(open.length).toBe(1)
  const settings = sidebar().querySelector('div.side-settings')!
  expect(within(settings as HTMLElement).getByRole('group', { name: 'Look' })).toBeTruthy()
  expect(sidebar().querySelector('.side-nav .theme-switch')).toBeNull()
})

it('the map home leads with a Start here button into the first lesson', () => {
  at('/')
  const a = screen.getByTestId('start-here') as HTMLAnchorElement
  expect(a.textContent).toMatch(/Start here/)
  expect(a.getAttribute('href')).toMatch(/^\/c\//)
})

it('first visit shows no Continue card', () => {
  at('/')
  expect(within(sidebar()).queryByTestId('side-continue')).toBeNull()
})
