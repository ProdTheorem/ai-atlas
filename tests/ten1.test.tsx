// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { simulate } from '../src/core/scene.ts'
import { App } from '../src/ui/App.tsx'

afterEach(cleanup)
const IDS = [
  'prompt-injection-defence',
  'rag-hybrid-retrieval',
  'llm-judge-calibration',
  'agent-stop-conditions',
  'context-window-budget',
]
const seeds = [1, 2, 3, 4, 5, 6, 7, 8]
const sum = (f: (s: number) => number) => seeds.reduce((n, s) => n + f(s), 0)
const m = (id: string, s: number, k: Record<string, number>, lane: string) =>
  simulate(scenes.get(id)!, s, k)[lane].metrics
const has = (id: string, s: number, k: Record<string, number>, lane: string, text: string) =>
  simulate(scenes.get(id)!, s, k)[lane].events.filter((e) => e.caption?.includes(text)).length

it('prompt-injection-defence: scanning leaks less but not zero at moderate strength', () => {
  const id = IDS[0],
    k = { attacks: 10, defence: 3 }
  expect(sum((s) => has(id, s, k, 'guarded', 'leaks'))).toBeLessThan(
    sum((s) => has(id, s, k, 'open', 'leaks')),
  )
  expect(sum((s) => has(id, s, k, 'guarded', 'leaks'))).toBeGreaterThan(0)
})

it('rag-hybrid-retrieval: hybrid fixes ID queries; too much keyword weight hurts plain ones', () => {
  const id = IDS[1]
  expect(sum((s) => m(id, s, { idShare: 10, keywordWeight: 6 }, 'hybrid').rework)).toBeLessThan(
    sum((s) => m(id, s, { idShare: 10, keywordWeight: 6 }, 'embeddings').rework),
  )
  expect(sum((s) => m(id, s, { idShare: 0, keywordWeight: 10 }, 'hybrid').rework)).toBeGreaterThan(
    sum((s) => m(id, s, { idShare: 0, keywordWeight: 10 }, 'embeddings').rework),
  )
})

it('llm-judge-calibration: a lenient judge misses bad outputs that labels catch', () => {
  const id = IDS[2],
    k = { badShare: 4, strictness: 0 }
  expect(sum((s) => has(id, s, k, 'raw', 'MISSES'))).toBeGreaterThan(0)
  expect(sum((s) => has(id, s, k, 'calibrated', 'person catches'))).toBeGreaterThan(0)
})

it('agent-stop-conditions: cap saves steps on impossible tasks, but a low cap cuts off solvable ones', () => {
  const id = IDS[3]
  expect(sum((s) => m(id, s, { impossible: 10, cap: 6 }, 'capped').cost)).toBeLessThan(
    sum((s) => m(id, s, { impossible: 10, cap: 6 }, 'uncapped').cost),
  )
  expect(
    sum((s) => has(id, s, { impossible: 0, cap: 2 }, 'capped', 'solvable task was cut off')),
  ).toBeGreaterThan(0)
})

it('context-window-budget: overflow drops the rule; eager compaction loses details', () => {
  const id = IDS[4]
  expect(
    sum((s) => has(id, s, { turnSize: 5, threshold: 8 }, 'append', 'ignores the rule')),
  ).toBeGreaterThan(0)
  expect(sum((s) => has(id, s, { turnSize: 5, threshold: 8 }, 'budget', 'ignores the rule'))).toBe(
    0,
  )
  expect(
    sum((s) => has(id, s, { turnSize: 3, threshold: 2 }, 'budget', 'lost a detail')),
  ).toBeGreaterThan(0)
})

it('DoD: schema, sources, links, assumptions, captions, determinism, at most 3 knobs', () => {
  for (const id of IDS) {
    const c = concepts.get(id)!,
      scene = scenes.get(id)!
    expect(c.sources.every((x) => x.author && x.date)).toBe(true)
    for (const l of c.links) expect(concepts.has(l.to), `${id} -> ${l.to}`).toBe(true)
    expect(Object.keys(scene.knobs).length).toBeLessThanOrEqual(3)
    expect(scene.assumptions.length).toBeGreaterThan(0)
    expect(simulate(scene, 4)).toEqual(simulate(scene, 4))
    for (const tl of Object.values(simulate(scene, 5)))
      for (const e of tl.events) expect(e.caption).toBeTruthy()
  }
})

it('pages render and end in a verdict via their failure buttons', () => {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce'),
    media: q,
  })) as typeof window.matchMedia
  for (const [id, button] of [
    [IDS[0], 'Show the failure case: weak scanner'],
    [IDS[1], 'Show the failure case: ID-heavy queries'],
    [IDS[2], 'Show the failure case: lenient judge'],
    [IDS[3], 'Show the failure case: cap too low'],
    [IDS[4], 'Show the failure case: big turns overflow'],
  ] as const) {
    cleanup()
    render(
      <MemoryRouter initialEntries={[`/c/${id}`]}>
        <App concepts={concepts} scenes={scenes} />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: button }))
    for (
      let i = 0;
      i < 300 &&
      !(screen.getByRole('button', { name: 'Step forward' }) as HTMLButtonElement).disabled;
      i++
    ) {
      fireEvent.click(screen.getByRole('button', { name: 'Step forward' }))
    }
    expect(screen.getByTestId('results').textContent, id).toMatch(/\w/)
  }
})
