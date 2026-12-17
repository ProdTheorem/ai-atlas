// @vitest-environment jsdom
// One generic test for every concept folder: no concept ids or caption text here.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { checkClaim } from '../src/core/claims.ts'
import { concepts, paths, scenes } from '../src/core/content.ts'
import { defineScene, simulate, type Scene } from '../src/core/scene.ts'
import { ConceptError, parsePath } from '../src/core/schema.ts'
import { App } from '../src/ui/App.tsx'
import { finishRun, next, toEnd, toResult } from './stepper.ts'

afterEach(cleanup)
const all = [...scenes].sort(([a], [b]) => a.localeCompare(b))
/** The same scene with its lanes declared in the opposite key order. */
const swapped = (s: Scene) =>
  defineScene({ ...s, lanes: Object.fromEntries(Object.entries(s.lanes).reverse()) })

describe.each(all)('%s', (id, scene) => {
  it('meets the definition of done', () => {
    const c = concepts.get(id)!
    expect(c, `${id} has a concept.yaml`).toBeTruthy()
    expect(c.sources.every((x) => x.author && x.date)).toBe(true)
    const linkedTo = [...concepts.values()].some((o) => o.links.some((l) => l.to === id))
    expect(c.links.length > 0 || linkedTo, `${id} links to or from another concept`).toBe(true)
    for (const l of c.links) expect(concepts.has(l.to), `${id} -> ${l.to}`).toBe(true)
    expect(Object.keys(scene.knobs).length).toBeLessThanOrEqual(3)
    expect(scene.assumptions.length).toBeGreaterThan(0)
    expect(scene.roles).toBeTruthy()
    expect(scene.claims?.length).toBeGreaterThan(0)
    expect(simulate(scene, 4)).toEqual(simulate(scene, 4))
    for (const tl of Object.values(simulate(scene, 5)))
      for (const e of tl.events) expect(e.caption).toBeTruthy()
  })

  it.each((scene.claims ?? []).map((c) => [c.says, c] as const))('claim: %s', (_, claim) => {
    const r = checkClaim(scene, claim)
    expect(r.ok, `${JSON.stringify(claim)} -> ${JSON.stringify(r)}`).toBe(true)
  })

  it('lane key order cannot change the lanes, the verdict or the claims', () => {
    const flipped = swapped(scene)
    for (const k of [
      {},
      ...(scene.presentation?.failures ?? []).map((f) => ({ [f.knob]: f.value })),
    ]) {
      const [a, b] = [simulate(scene, 3, k), simulate(flipped, 3, k)]
      expect(Object.keys(b)).toEqual(Object.keys(a))
      expect(Object.keys(a).slice(0, 2)).toEqual([scene.roles!.without, scene.roles!.with])
      if (scene.presentation)
        expect(scene.presentation.verdict(b)).toBe(scene.presentation.verdict(a))
    }
    for (const c of scene.claims ?? []) expect(checkClaim(flipped, c)).toEqual(checkClaim(scene, c))
  })

  it.runIf(scene.presentation)('page renders both lanes and ends in a verdict', () => {
    window.matchMedia = ((q: string) => ({
      matches: q.includes('reduce'),
      media: q,
    })) as typeof window.matchMedia
    render(
      <MemoryRouter initialEntries={[`/c/${id}`]}>
        <App concepts={concepts} scenes={scenes} />
      </MemoryRouter>,
    )
    for (const lane of Object.keys(scene.lanes))
      expect(screen.getByTestId(`lane-${lane}`)).toBeTruthy()
    toResult()
    const before = screen.getByTestId('results').textContent
    expect(screen.getByTestId('results').querySelector('.verdict')).toBeTruthy()
    toEnd()
    // The end screen offers a failure case; it goes back to Predict for the new setup.
    fireEvent.click(screen.getByRole('button', { name: scene.presentation!.failures[0].label }))
    next() // skip the prediction
    finishRun()
    expect(screen.getByTestId('status').textContent).toBe('Finished')
    expect(screen.getByTestId('results').textContent).not.toBe(before)
  })
})

describe('learning paths and levels', () => {
  const rank = { intro: 0, core: 1, advanced: 2 }

  it('every path parses and names known concepts', () => {
    expect(paths.length).toBeGreaterThan(0)
    for (const p of paths) for (const i of p.ids) expect(concepts.has(i), i).toBe(true)
    expect(() => parsePath({ title: 'x', ids: ['Not Kebab'] }, 'bad.yaml')).toThrow(ConceptError)
    expect(() => parsePath({ title: 'x', ids: [], extra: 1 }, 'bad.yaml')).toThrow(/bad\.yaml/)
  })

  it('no concept links forward to a higher level', () => {
    const forward = [...concepts.values()].flatMap((c) =>
      c.links
        .filter((l) => concepts.has(l.to) && rank[concepts.get(l.to)!.level] > rank[c.level])
        .map((l) => `${c.id} (${c.level}) -> ${l.to} (${concepts.get(l.to)!.level})`),
    )
    expect(forward).toEqual([])
  })
})
