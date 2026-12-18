// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { concepts, goals, practitioners, scenes, tracks } from '../src/core/content.ts'
import { trackForGoal, trackSections } from '../src/core/tracks.ts'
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
  'reliable-delegation',
]

it('loads the six goals in order, and every concept and practitioner id exists', () => {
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

function Where() {
  const l = useLocation()
  return <output data-testid="where">{l.pathname + l.hash}</output>
}
const at = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <App concepts={concepts} scenes={scenes} />
      <Where />
    </MemoryRouter>,
  )

it('every goal is shown on some track, so every old goal link has a home', () => {
  for (const g of goals) expect(trackForGoal(g.id, tracks, goals)?.anchor).toBe(`goal-${g.id}`)
  expect(trackForGoal('nope', tracks, goals)).toBeUndefined()
})

it('/goal/<id> redirects to the track section for that goal, with aim, stages and practitioners', () => {
  const to = trackForGoal('coding-agents', tracks, goals)!
  at('/goal/coding-agents')
  expect(screen.getByTestId('where').textContent).toBe(`/tracks/${to.track}#goal-coding-agents`)
  const track = tracks.find((t) => t.id === to.track)!
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(track.title)
  const sec = document.getElementById('goal-coding-agents')!
  expect(sec.hasAttribute('data-target')).toBe(true)
  expect(sec.getAttribute('aria-label')).toBe('Coding agents')
  expect(within(sec).getByText(goals[0].aim)).toBeTruthy()
  expect(within(sec).getByRole('heading', { name: 'Novice' })).toBeTruthy()
  expect(within(sec).getByRole('link', { name: 'Simon Willison' })).toBeTruthy()
})

it('a goal shared by several tracks lands on the first track that shows it', () => {
  const to = trackForGoal('background-agents', tracks, goals)!
  const first = tracks.find((t) =>
    trackSections(t, goals).some((s) => s.goal === 'background-agents'),
  )!
  expect(to.track).toBe(first.id)
  at('/goal/background-agents')
  expect(screen.getByTestId('where').textContent).toBe(`/tracks/${first.id}#goal-background-agents`)
})

it('an unknown goal redirects to the tracks list', () => {
  at('/goal/nope')
  expect(screen.getByTestId('where').textContent).toBe('/tracks')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Tracks')
})
