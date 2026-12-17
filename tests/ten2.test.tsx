// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { simulate } from '../src/core/scene.ts'
import { App } from '../src/ui/App.tsx'

afterEach(cleanup)
const IDS = [
  'prompt-caching',
  'retries-and-fallbacks',
  'observability-tracing',
  'train-small-model',
  'human-in-the-loop-review',
]
const seeds = [1, 2, 3, 4, 5, 6, 7, 8]
const sum = (f: (s: number) => number) => seeds.reduce((n, s) => n + f(s), 0)
const m = (id: string, s: number, k: Record<string, number>, lane: string) =>
  simulate(scenes.get(id)!, s, k)[lane].metrics
const has = (id: string, s: number, k: Record<string, number>, lane: string, text: string) =>
  simulate(scenes.get(id)!, s, k)[lane].events.filter((e) => e.caption?.includes(text)).length

it('prompt-caching: cheaper when stable, costlier when the prefix keeps changing', () => {
  const id = IDS[0]
  expect(sum((s) => m(id, s, { prefix: 8, gap: 1, churn: 0 }, 'cached').cost)).toBeLessThan(
    sum((s) => m(id, s, { prefix: 8, gap: 1, churn: 0 }, 'plain').cost),
  )
  expect(sum((s) => m(id, s, { prefix: 8, gap: 8, churn: 0 }, 'cached').cost)).toBeGreaterThan(
    sum((s) => m(id, s, { prefix: 8, gap: 8, churn: 0 }, 'plain').cost),
  )
})

it('retries-and-fallbacks: retries rescue blips; an outage makes them slow', () => {
  const id = IDS[1]
  expect(
    sum((s) => has(id, s, { failRate: 6, outage: 0, retries: 3 }, 'resilient', 'FAILED')),
  ).toBeLessThan(sum((s) => has(id, s, { failRate: 6, outage: 0, retries: 3 }, 'single', 'FAILED')))
  expect(
    sum((s) => m(id, s, { failRate: 3, outage: 10, retries: 5 }, 'resilient').ticks),
  ).toBeGreaterThan(
    sum((s) => m(id, s, { failRate: 3, outage: 10, retries: 5 }, 'single').ticks) + 100,
  )
})

it('observability-tracing: traces cut debugging effort; thin sampling loses it', () => {
  const id = IDS[2]
  expect(sum((s) => m(id, s, { steps: 6, bugRate: 6, sampling: 10 }, 'traced').cost)).toBeLessThan(
    sum((s) => m(id, s, { steps: 6, bugRate: 6, sampling: 10 }, 'logsOnly').cost),
  )
  expect(
    sum((s) =>
      has(id, s, { steps: 6, bugRate: 6, sampling: 1 }, 'traced', 'no trace for this one'),
    ),
  ).toBeGreaterThan(0)
})

it('train-small-model: pays back at volume, fails under drift and at low volume', () => {
  const id = IDS[3]
  expect(sum((s) => m(id, s, { volume: 8, examples: 8, drift: 0 }, 'small').cost)).toBeLessThan(
    sum((s) => m(id, s, { volume: 8, examples: 8, drift: 0 }, 'large').cost),
  )
  expect(sum((s) => m(id, s, { volume: 2, examples: 8, drift: 0 }, 'small').cost)).toBeGreaterThan(
    sum((s) => m(id, s, { volume: 2, examples: 8, drift: 0 }, 'large').cost),
  )
  expect(
    sum((s) => m(id, s, { volume: 8, examples: 8, drift: 8 }, 'small').rework),
  ).toBeGreaterThan(sum((s) => m(id, s, { volume: 8, examples: 8, drift: 8 }, 'large').rework))
})

it('human-in-the-loop-review: gate catches defects, fatigue lets some through', () => {
  const id = IDS[4]
  expect(
    sum((s) => m(id, s, { defects: 5, reviewShare: 10, fatigue: 0 }, 'reviewed').defectsCaught),
  ).toBeGreaterThan(0)
  expect(
    sum((s) =>
      has(
        id,
        s,
        { defects: 8, reviewShare: 10, fatigue: 10 },
        'reviewed',
        'tired reviewer approved',
      ),
    ),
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
    [IDS[0], 'Show the failure case: prefix keeps changing'],
    [IDS[1], 'Show the failure case: outage with many retries'],
    [IDS[2], 'Show the failure case: traces sampled too thin'],
    [IDS[3], 'Show the failure case: live inputs drift'],
    [IDS[4], 'Show the failure case: tired reviewer'],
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
