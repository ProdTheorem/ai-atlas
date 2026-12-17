// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { scenes } from '../src/core/content.ts'
import { simulate } from '../src/core/scene.ts'
import { stateAt } from '../src/core/state.ts'
import { renderers } from '../src/ui/renderers/index.ts'

const files = (d: string): string[] =>
  readdirSync(d).flatMap((f) =>
    statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)],
  )

it('AC-9: every renderer draws every scene from the same timelines, and content/ never imports the UI', () => {
  expect(renderers.length).toBeGreaterThan(1)
  for (const [id, scene] of scenes) {
    for (const [lane, tl] of Object.entries(simulate(scene, 3))) {
      for (const step of [0, Math.floor(tl.events.length / 2), tl.events.length]) {
        const state = stateAt(tl.events, step)
        for (const r of renderers) {
          expect(
            renderToStaticMarkup(<>{r.draw(state, { width: 480, height: 200 })}</>),
            `${r.id} ${id}/${lane}@${step}`,
          ).toContain('<svg')
        }
      }
    }
  }
  for (const f of files('content').filter((f) => /\.(ts|tsx)$/.test(f))) {
    expect(readFileSync(f, 'utf8'), f).not.toMatch(/src\/ui|renderers/)
  }
})
