import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { scaffoldConcept } from '../scripts/scaffold.ts'
import { buildRegistry } from '../src/core/registry.ts'

let root = ''
afterEach(() => rmSync(root, { recursive: true, force: true }))

const listFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listFiles(join(dir, e.name)) : [join(dir, e.name)],
  )

it('new-concept scaffolds a valid folder that needs no edits outside it (AC-3)', () => {
  root = mkdtempSync(join(tmpdir(), 'atlas-'))
  scaffoldConcept(root, 'my-new-idea')

  const written = listFiles(root).map((p) => relative(root, p).split(sep).join('/'))
  expect(written.sort()).toEqual([
    'content/concepts/my-new-idea/concept.yaml',
    'content/concepts/my-new-idea/lesson.md',
  ])

  // Feed the files to the registry exactly as import.meta.glob would; it must be discovered and valid.
  const read = (name: string) => ({
    [`/content/concepts/my-new-idea/${name}`]: readFileSync(
      join(root, 'content/concepts/my-new-idea', name),
      'utf8',
    ),
  })
  const registry = buildRegistry(read('concept.yaml'), read('lesson.md'))
  expect(registry.get('my-new-idea')?.title).toBe('My new idea')
})
