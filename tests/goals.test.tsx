// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { concepts, goals, practitioners, scenes } from '../src/core/content.ts'
import { buildGoals, goalProblems, goalStages } from '../src/core/goals.ts'
import { App } from '../src/ui/App.tsx'

afterEach(cleanup)
beforeEach(() => {
  localStorage.clear()
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce'),
    media: q,
  })) as typeof window.matchMedia
})
const people = new Set(practitioners.map((p) => p.id))
const GOALS = [
  'coding-agents',
  'background-agents',
  'personal-agents',
  'building-agents',
  'choosing-models',
]

it('loads the five goals in order, and every concept and practitioner id exists', () => {
  expect(goals.map((g) => g.id)).toEqual(GOALS)
  for (const g of goals) {
    expect(goalProblems(g, concepts, people)).toEqual([])
    expect(goalStages(g)[0].title).toBe('Novice')
  }
})

it('rejects unknown ids, repeats and folder mismatches, naming the file', () => {
  const yaml = (id: string, c: string, p = '[]') =>
    `id: ${id}\ntitle: T\norder: 1\naim: A\npath:\n  novice: [${c}]\n  practitioner: []\n  expert: [swarm-vs-single]\npractitioners: ${p}\n`
  const file = '/content/goals/a/goal.yaml'
  expect(buildGoals({ [file]: yaml('a', 'serial-vs-parallel') }, concepts, people)).toHaveLength(1)
  expect(() => buildGoals({ [file]: yaml('a', 'no-such-concept') }, concepts, people)).toThrow(
    /goals\/a.*\n.*no-such-concept/,
  )
  expect(() => buildGoals({ [file]: yaml('a', 'swarm-vs-single') }, concepts, people)).toThrow(
    /twice/,
  )
  expect(() =>
    buildGoals({ [file]: yaml('a', 'serial-vs-parallel', '[nobody]') }, concepts, people),
  ).toThrow(/unknown practitioner id: nobody/)
  expect(() => buildGoals({ [file]: yaml('b', 'serial-vs-parallel') })).toThrow(/folder/)
})

it('the sidebar lists the goals above Areas, and a goal page shows aim, path and practitioners', () => {
  render(
    <MemoryRouter initialEntries={['/goal/coding-agents']}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )
  const side = screen.getByRole('complementary', { name: 'Sidebar' })
  const group = within(side).getByRole('group', { name: 'Start from a goal' })
  const links = within(group).getAllByRole('link')
  expect(links.map((l) => l.textContent)).toEqual(goals.map((g) => g.title))
  const areas = within(side).getByRole('link', { name: 'Areas' })
  expect(group.compareDocumentPosition(areas) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Coding agents')
  expect(screen.getByText(goals[0].aim)).toBeTruthy()
  const path = screen.getByRole('list', { name: 'Path' })
  for (const s of ['Novice', 'Practitioner', 'Expert'])
    expect(within(path).getByRole('heading', { name: s })).toBeTruthy()
  const who = screen.getByRole('region', { name: 'Practitioners' })
  expect(within(who).getByRole('link', { name: 'Simon Willison' })).toBeTruthy()
})

it('an unknown goal shows not found', () => {
  render(
    <MemoryRouter initialEntries={['/goal/nope']}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Goal not found')
})
