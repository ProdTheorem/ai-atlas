// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { simulate, type Timeline } from '../src/core/scene.ts'
import { App } from '../src/ui/App.tsx'

afterEach(cleanup)
const seeds = [1, 2, 3, 4, 5, 6, 7, 8]
const sp = scenes.get('serial-vs-parallel')!
const ac = scenes.get('acceptance-criteria')!
const shipped = (tl: Timeline) =>
  tl.events.filter((e) => e.caption?.endsWith('ships with a defect')).length
const sum = (f: (s: number) => number) => seeds.reduce((n, s) => n + f(s), 0)

it('serial-vs-parallel: independent steps speed up, a chain does not', () => {
  for (const s of seeds) {
    const ok = simulate(sp, s, { dependent: 0 })
    expect(ok.parallel.metrics.ticks).toBeLessThan(ok.serial.metrics.ticks)
    const bad = simulate(sp, s, { dependent: 5 })
    expect(bad.parallel.metrics.ticks).toBeGreaterThan(bad.serial.metrics.ticks)
    expect(bad.parallel.metrics.cost).toBeGreaterThan(bad.serial.metrics.cost)
    expect(bad.parallel.events.some((e) => e.kind === 'gate-fail')).toBe(true) // reuses the Gate primitive
  }
})

it('acceptance-criteria: vague criteria let defects through, strict ones cause rework', () => {
  const vague = (s: number) => shipped(simulate(ac, s, { strictness: 0 }).gated)
  const mid = (s: number) => shipped(simulate(ac, s, { strictness: 7 }).gated)
  expect(sum(vague)).toBeGreaterThan(sum(mid))
  const rework = (k: number) => sum((s) => simulate(ac, s, { strictness: k }).gated.metrics.rework)
  expect(rework(10)).toBeGreaterThan(rework(6))
  expect(sum((s) => simulate(ac, s, { strictness: 7 }).ungated.metrics.cost)).toBeLessThan(
    sum((s) => simulate(ac, s, { strictness: 7 }).gated.metrics.cost),
  )
})

it('DoD: sources, mutual links, assumptions, captions on every event', () => {
  for (const [id, scene] of [
    ['serial-vs-parallel', sp],
    ['acceptance-criteria', ac],
  ] as const) {
    const c = concepts.get(id)!
    expect(c.sources.every((x) => x.author && x.date)).toBe(true)
    expect(c.links.length).toBeGreaterThan(0)
    for (const l of c.links) expect(concepts.has(l.to)).toBe(true)
    expect(scene.assumptions.length).toBeGreaterThan(0)
    for (const tl of Object.values(simulate(scene, 5)))
      for (const e of tl.events) expect(e.caption).toBeTruthy()
  }
  expect(concepts.get('swarm-vs-single')!.links.some((l) => l.to === 'serial-vs-parallel')).toBe(
    true,
  )
})

it('both concept pages render lanes and end in a verdict via the failure buttons', () => {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce'),
    media: q,
  })) as typeof window.matchMedia
  for (const [id, lanes, button, verdict] of [
    ['serial-vs-parallel', ['serial', 'parallel'], 'Show the failure case', /does not pay off/],
    [
      'acceptance-criteria',
      ['ungated', 'gated'],
      'Show the failure case: vague criteria',
      /too vague/,
    ],
  ] as const) {
    cleanup()
    render(
      <MemoryRouter initialEntries={[`/c/${id}`]}>
        <App concepts={concepts} scenes={scenes} />
      </MemoryRouter>,
    )
    for (const l of lanes) expect(screen.getByTestId(`lane-${l}`)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: button }))
    for (
      let i = 0;
      i < 120 &&
      !(screen.getByRole('button', { name: 'Step forward' }) as HTMLButtonElement).disabled;
      i++
    ) {
      fireEvent.click(screen.getByRole('button', { name: 'Step forward' }))
    }
    expect(screen.getByTestId('results').textContent).toMatch(verdict)
  }
})
