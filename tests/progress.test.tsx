// @vitest-environment jsdom
// #120: reader progress — pure helpers, then the map, sidebar and "Your progress" page.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { App } from '../src/ui/App.tsx'
import {
  emptyProgress,
  exportProgress,
  groupCounts,
  loadProgress,
  markDone,
  markPrediction,
  milestones,
  parseProgress,
  PROGRESS_KEY,
  progressStore,
} from '../src/ui/progress.ts'
import { finishRun, toEnd } from './stepper.ts'

afterEach(cleanup)
beforeEach(() => {
  localStorage.clear()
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

describe('helpers', () => {
  const areas = [
    { id: 'a', title: 'A', ids: ['x', 'y'] },
    { id: 'b', title: 'B', ids: ['z'] },
  ]

  it('marks lessons done once, keeping the first date', () => {
    const p = markDone(markDone(emptyProgress(), 'x', '2026-01-01'), 'x', '2026-02-02')
    expect(p.done).toEqual({ x: '2026-01-01' })
  })

  it('keeps only right predictions, once per lesson', () => {
    let p = markPrediction(emptyProgress(), 'x', false)
    p = markPrediction(markPrediction(p, 'x', true), 'x', true)
    expect(p.right).toEqual(['x'])
  })

  it('counts per group and reaches milestones', () => {
    let p = markDone(emptyProgress(), 'z', 'd')
    expect(groupCounts(p, areas).map((g) => [g.done, g.total, g.complete])).toEqual([
      [0, 2, false],
      [1, 1, true],
    ])
    for (const id of ['1', '2', '3', '4']) p = markPrediction(p, id, true)
    const reached = () =>
      milestones(p, areas)
        .filter((m) => m.reached)
        .map((m) => m.id)
    expect(reached()).toEqual(['first-lesson', 'first-area'])
    p = markPrediction(p, '5', true)
    expect(reached()).toEqual(['first-lesson', 'predicted-5', 'first-area'])
  })

  it('parses its own export and survives bad input', () => {
    const p = markPrediction(markDone(emptyProgress(), 'x', 'd'), 'x', true)
    expect(parseProgress(exportProgress(p))).toEqual(p)
    expect(parseProgress('not json')).toEqual(emptyProgress())
    expect(parseProgress('{"done":[1],"right":[2,"y"]}')).toEqual({ v: 1, done: {}, right: ['y'] })
  })

  it('the store saves to localStorage and resets', () => {
    progressStore.finish('x')
    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY)!).done.x).toBeTruthy()
    progressStore.reset()
    expect(loadProgress()).toEqual(emptyProgress())
  })
})

const id = 'swarm-vs-single'
const lesson = concepts.get(id)!

it('finishing the Check step marks the lesson done: map star filled, sidebar ✓ and count', () => {
  page(`/c/${id}`)
  expect(screen.queryByTestId(`side-done-${id}`)).toBeNull()
  toEnd()
  expect(loadProgress().done[id]).toBeTruthy()
  expect(screen.getByTestId(`side-done-${id}`)).toBeTruthy()
  const n = [...concepts.values()].filter((c) => c.category === lesson.category).length
  expect(screen.getByTestId(`side-area-${lesson.category}`).textContent).toMatch(
    new RegExp(`· 1/${n}$`),
  )
  cleanup()
  page('/')
  fireEvent.keyDown(screen.getByTestId(`area-${lesson.category}`), { key: 'Enter' })
  expect(screen.getByTestId(`node-${id}`).getAttribute('data-done')).toBe('true')
})

it('exactly one prediction choice counts as right', () => {
  page(`/c/${id}`)
  fireEvent.click(screen.getByTestId('continue'))
  const n = within(screen.getByTestId('predict')).getAllByRole('radio').length
  cleanup()
  const right: boolean[] = []
  for (let i = 0; i < n; i++) {
    localStorage.clear()
    page(`/c/${id}`)
    fireEvent.click(screen.getByTestId('continue'))
    fireEvent.click(within(screen.getByTestId('predict')).getAllByRole('radio')[i])
    fireEvent.click(screen.getByTestId('lock-in'))
    finishRun()
    right.push(loadProgress().right.includes(id))
    cleanup()
  }
  expect(right.filter(Boolean).length).toBe(1)
})

it('"Your progress" shows badges, milestones and resets after confirming', () => {
  for (const c of concepts.values()) if (c.category === lesson.category) progressStore.finish(c.id)
  page('/progress')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Your progress')
  expect(screen.getByTestId(`badge-${lesson.category}`)).toBeTruthy()
  expect(screen.getByTestId('milestone-first-lesson').hasAttribute('data-reached')).toBe(true)
  expect(screen.getByTestId('milestone-first-area').hasAttribute('data-reached')).toBe(true)
  expect(screen.getByTestId('milestone-predicted-5').hasAttribute('data-reached')).toBe(false)
  expect(screen.getByRole('link', { name: 'Export as JSON' }).getAttribute('download')).toBe(
    'ai-atlas-progress.json',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Reset progress' }))
  fireEvent.click(screen.getByRole('button', { name: 'Yes, reset' }))
  expect(screen.queryByTestId(`badge-${lesson.category}`)).toBeNull()
  expect(screen.getByTestId('progress-summary').textContent).toMatch(/^0 of/)
  expect(screen.getByTestId('side-progress')).toBeTruthy()
})

it('a finished track earns a track badge', async () => {
  const { tracks, goals } = await import('../src/core/content.ts')
  const { trackConcepts } = await import('../src/core/tracks.ts')
  const t = tracks[0]
  page('/progress')
  expect(screen.getByTestId(`pp-track-${t.id}`)).toBeTruthy()
  expect(screen.queryByTestId(`badge-${t.id}`)).toBeNull()
  cleanup()
  for (const id of trackConcepts(t, goals)) progressStore.finish(id)
  page('/progress')
  expect(screen.getByTestId(`badge-${t.id}`).textContent).toMatch(/Track complete/)
})
