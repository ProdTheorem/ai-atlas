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

it('structured-output: schema removes retries but not wrong values', () => {
  const id = 'structured-output',
    k = { fields: 10, ambiguity: 10 }
  expect(sum((s) => m(id, s, k, 'freeText').rework)).toBeGreaterThan(0)
  expect(sum((s) => m(id, s, k, 'schema').rework)).toBe(0)
  expect(sum((s) => m(id, s, k, 'schema').defectsCaught)).toBeGreaterThan(0)
  expect(sum((s) => done(id, s, k, 'schema', 'wrong value'))).toBeGreaterThan(0)
})

it('least-privilege-tools: allowlist blocks damage, tight list stalls work', () => {
  const id = 'least-privilege-tools'
  expect(sum((s) => done(id, s, { risk: 10, needs: 0 }, 'broad', 'damaging'))).toBeGreaterThan(
    sum((s) => done(id, s, { risk: 10, needs: 0 }, 'narrow', 'damaging')),
  )
  expect(sum((s) => m(id, s, { risk: 0, needs: 10 }, 'narrow').rework)).toBeGreaterThan(
    sum((s) => m(id, s, { risk: 0, needs: 0 }, 'narrow').rework),
  )
  const tl = simulate(scenes.get(id)!, 3, { risk: 10, needs: 5 }).narrow
  expect(tl.events.some((e) => e.kind === 'gate-fail')).toBe(true) // reuses the Gate primitive
})

it('small-vs-large-model: small is cheaper, but wrong on hard tasks', () => {
  const id = 'small-vs-large-model'
  for (const s of seeds)
    expect(m(id, s, { difficulty: 5, gap: 5 }, 'small').cost).toBeLessThan(
      m(id, s, { difficulty: 5, gap: 5 }, 'large').cost,
    )
  expect(sum((s) => done(id, s, { difficulty: 10, gap: 5 }, 'small', 'wrong'))).toBeGreaterThan(
    sum((s) => done(id, s, { difficulty: 10, gap: 5 }, 'large', 'wrong')) + 20,
  )
})

it('DoD for the batch: category, dated sources, known links, assumptions, captions, determinism', () => {
  for (const id of ['structured-output', 'least-privilege-tools', 'small-vs-large-model']) {
    const c = concepts.get(id)!,
      scene = scenes.get(id)!
    expect(c.sources.every((x) => x.author && x.date)).toBe(true)
    for (const l of c.links) expect(concepts.has(l.to), `${id} -> ${l.to}`).toBe(true)
    expect(c.links.length).toBeGreaterThan(0)
    expect(Object.keys(scene.knobs).length).toBeLessThanOrEqual(3)
    expect(scene.assumptions.length).toBeGreaterThan(0)
    expect(simulate(scene, 4)).toEqual(simulate(scene, 4))
    for (const tl of Object.values(simulate(scene, 5)))
      for (const e of tl.events) expect(e.caption).toBeTruthy()
  }
  expect(concepts.get('small-vs-large-model')!.category).toBe('models')
})

it('pages render and end in a verdict via their failure buttons', () => {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce'),
    media: q,
  })) as typeof window.matchMedia
  for (const [id, button, verdict] of [
    ['structured-output', 'Show the failure case: valid but wrong', /Parse failures/],
    ['least-privilege-tools', 'Show the failure case: over-tight allowlist', /Damaging actions/],
    ['small-vs-large-model', 'Show the failure case: hard tasks', /Wrong answers/],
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

it('router-vs-one-big-model: routing saves cost on a mix, a lazy router ships wrong answers', () => {
  const id = 'router-vs-one-big-model'
  for (const s of seeds)
    expect(m(id, s, { difficulty: 3, threshold: 5 }, 'routed').cost).toBeLessThan(
      m(id, s, { difficulty: 3, threshold: 5 }, 'big').cost,
    )
  const k = { difficulty: 10, threshold: 10 }
  expect(sum((s) => done(id, s, k, 'routed', 'wrong'))).toBeGreaterThan(
    sum((s) => done(id, s, k, 'big', 'wrong')) + 20,
  )
  const c = concepts.get(id)!,
    scene = scenes.get(id)!
  expect(c.sources.every((x) => x.author && x.date)).toBe(true)
  expect(c.links.every((l) => concepts.has(l.to))).toBe(true)
  expect(simulate(scene, 4)).toEqual(simulate(scene, 4))
  for (const tl of Object.values(simulate(scene, 5)))
    for (const e of tl.events) expect(e.caption).toBeTruthy()
})
