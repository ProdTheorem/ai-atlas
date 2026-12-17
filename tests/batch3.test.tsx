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
const done = (id: string, s: number, k: Record<string, number>, lane: string, text: string) =>
  simulate(scenes.get(id)!, s, k)[lane].events.filter(
    (e) => e.kind === 'done' && e.caption?.includes(text),
  ).length

it('sampling-temperature: high temperature hurts factual tasks, helps brainstorming', () => {
  const id = 'sampling-temperature'
  expect(sum((s) => m(id, s, { temperature: 10, variety: 0 }, 'sampled').rework)).toBeGreaterThan(
    sum((s) => m(id, s, { temperature: 10, variety: 0 }, 'greedy').rework),
  )
  expect(sum((s) => m(id, s, { temperature: 5, variety: 10 }, 'sampled').rework)).toBeLessThan(
    sum((s) => m(id, s, { temperature: 5, variety: 10 }, 'greedy').rework),
  )
})

it('semantic-cache: cheaper, but a loose threshold serves wrong answers', () => {
  const id = 'semantic-cache'
  const k = { repeats: 8, strictness: 5 }
  expect(sum((s) => m(id, s, k, 'cache').cost)).toBeLessThan(sum((s) => m(id, s, k, 'none').cost))
  expect(
    sum((s) => done(id, s, { repeats: 10, strictness: 0 }, 'cache', 'wrong cached')),
  ).toBeGreaterThan(
    sum((s) => done(id, s, { repeats: 10, strictness: 8 }, 'cache', 'wrong cached')) + 5,
  )
})

it('plan-then-execute: planning pays on complex tasks, not on trivial ones', () => {
  const id = 'plan-then-execute'
  expect(sum((s) => m(id, s, { complexity: 9, planQuality: 10 }, 'plan').ticks)).toBeLessThan(
    sum((s) => m(id, s, { complexity: 9, planQuality: 10 }, 'dive').ticks),
  )
  expect(sum((s) => m(id, s, { complexity: 0, planQuality: 10 }, 'plan').ticks)).toBeGreaterThan(
    sum((s) => m(id, s, { complexity: 0, planQuality: 10 }, 'dive').ticks),
  )
  expect(
    simulate(scenes.get(id)!, 3, { complexity: 5, planQuality: 5 }).plan.events.some((e) =>
      e.kind.startsWith('gate'),
    ),
  ).toBe(true)
})

it('DoD for the batch: schema, sources, links, assumptions, captions, determinism', () => {
  for (const id of ['sampling-temperature', 'semantic-cache', 'plan-then-execute']) {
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
  for (const [id, button, verdict] of [
    [
      'sampling-temperature',
      'Show the failure case: very high temperature',
      /Wasted or off-target/,
    ],
    ['semantic-cache', 'Show the failure case: loose threshold', /Wrong cached answers/],
    ['plan-then-execute', 'Show the failure case: simple task', /Finished in/],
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
      i < 200 &&
      !(screen.getByRole('button', { name: 'Step forward' }) as HTMLButtonElement).disabled;
      i++
    ) {
      fireEvent.click(screen.getByRole('button', { name: 'Step forward' }))
    }
    expect(screen.getByTestId('results').textContent, id).toMatch(verdict)
  }
})
