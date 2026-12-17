import { describe, expect, it } from 'vitest'
import { scenes } from '../src/core/content.ts'
import { defineScene, simulate } from '../src/core/scene.ts'
import { stateAt } from '../src/core/state.ts'

describe('scene engine', () => {
  it.each([...scenes.keys()])(
    '%s: same seed and knobs give identical timelines and metrics (AC-5)',
    (id) => {
      const scene = scenes.get(id)!
      expect(simulate(scene, 42, {})).toEqual(simulate(scene, 42, {}))
      expect(JSON.stringify(simulate(scene, 7, { agents: 3 }))).toBe(
        JSON.stringify(simulate(scene, 7, { agents: 3 })),
      )
    },
  )

  it('different seeds can give different timelines', () => {
    const scene = scenes.get('swarm-vs-single')!
    const runs = new Set([1, 2, 3, 4, 5].map((s) => JSON.stringify(simulate(scene, s))))
    expect(runs.size).toBeGreaterThan(1)
  })

  it('state at step N is a fold, so stepping back matches stepping forward', () => {
    const { events, metrics } = simulate(scenes.get('swarm-vs-single')!, 3).swarm
    expect(stateAt(events, 2)).toEqual(stateAt(events.slice(0, 3), 2))
    expect(stateAt(events, events.length).metrics).toEqual(metrics)
  })

  it('rejects more than 3 knobs (FR-2.5)', () => {
    const k = { min: 0, max: 1, default: 0 }
    expect(() =>
      defineScene({ knobs: { a: k, b: k, c: k, d: k }, lanes: { x: () => [] }, assumptions: [] }),
    ).toThrow('at most 3')
  })

  it('content never imports drawing code (FR-8.2)', () => {
    const files = import.meta.glob<string>('/content/**/*.{ts,tsx}', {
      query: '?raw',
      import: 'default',
      eager: true,
    })
    for (const [path, text] of Object.entries(files))
      expect(text, path).not.toMatch(/src\/ui|renderers|from "react/)
  })
})
