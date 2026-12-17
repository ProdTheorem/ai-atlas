// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { simulate } from '../src/core/scene.ts'
import { App } from '../src/ui/App.tsx'

afterEach(cleanup)
const seeds = [1, 2, 3, 4, 5, 6, 7, 8]
const sum = (f: (s: number) => number) => seeds.reduce((n, s) => n + f(s), 0)
const m = (id: string, s: number, k: Record<string, number>, lane: string) =>
  simulate(scenes.get(id)!, s, k)[lane].metrics

it('context-offloading: overflow without it, missed retrievals with it', () => {
  for (const s of seeds) {
    expect(m('context-offloading', s, { size: 10 }, 'inContext').rework).toBeGreaterThan(0)
    expect(m('context-offloading', s, { size: 10 }, 'offloaded').cost).toBeLessThan(
      m('context-offloading', s, { size: 10 }, 'inContext').cost,
    )
  }
  expect(
    sum((s) => m('context-offloading', s, { size: 2, precision: 0 }, 'offloaded').rework),
  ).toBeGreaterThan(
    sum((s) => m('context-offloading', s, { size: 2, precision: 0 }, 'inContext').rework) + 15,
  )
})

it('eval-gate-vs-vibes: a bigger set catches more, a tiny set leaks', () => {
  const caught = (c: number) =>
    sum((s) => m('eval-gate-vs-vibes', s, { fragility: 10, coverage: c }, 'evalSet').defectsCaught)
  expect(caught(9)).toBeGreaterThan(caught(1))
  expect(
    sum((s) => m('eval-gate-vs-vibes', s, { fragility: 10, coverage: 1 }, 'vibes').defectsCaught),
  ).toBe(0)
  const tl = simulate(scenes.get('eval-gate-vs-vibes')!, 3, { fragility: 10, coverage: 9 }).evalSet
  expect(tl.events.some((e) => e.kind === 'gate-fail')).toBe(true) // reuses the Gate primitive
})

it('agent-skills-vs-prompt-dump: vague descriptions misfire, a crowded dump gets ignored', () => {
  const id = 'agent-skills-vs-prompt-dump'
  expect(sum((s) => m(id, s, { description: 0 }, 'onDemand').rework)).toBeGreaterThan(
    sum((s) => m(id, s, { description: 10 }, 'onDemand').rework) + 10,
  )
  expect(sum((s) => m(id, s, { skills: 16 }, 'dump').rework)).toBeGreaterThan(
    sum((s) => m(id, s, { skills: 4 }, 'dump').rework),
  )
  for (const s of seeds)
    expect(m(id, s, { skills: 12, description: 10 }, 'onDemand').cost).toBeLessThan(
      m(id, s, { skills: 12 }, 'dump').cost,
    )
})

it('DoD for the batch: dated sources, known links, assumptions, captions, determinism', () => {
  for (const id of ['context-offloading', 'eval-gate-vs-vibes', 'agent-skills-vs-prompt-dump']) {
    const c = concepts.get(id)!,
      scene = scenes.get(id)!
    expect(c.sources.every((x) => x.author && x.date)).toBe(true)
    expect(c.links.length).toBeGreaterThan(0)
    for (const l of c.links) expect(concepts.has(l.to), `${id} -> ${l.to}`).toBe(true)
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
  for (const [id, button, verdict] of [
    ['context-offloading', 'Show the failure case: retrieval misses', /misses the key line/],
    ['eval-gate-vs-vibes', 'Show the failure case: tiny eval set', /Regressions shipped/],
    [
      'agent-skills-vs-prompt-dump',
      'Show the failure case: vague descriptions',
      /Skills rarely fire/,
    ],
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
      i < 150 &&
      !(screen.getByRole('button', { name: 'Step forward' }) as HTMLButtonElement).disabled;
      i++
    ) {
      fireEvent.click(screen.getByRole('button', { name: 'Step forward' }))
    }
    expect(screen.getByTestId('results').textContent, id).toMatch(verdict)
  }
})
