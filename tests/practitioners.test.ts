import { expect, it } from 'vitest'
import { concepts, practitioners } from '../src/core/content.ts'
import {
  buildPeopleRing,
  buildPractitioners,
  conceptsOf,
  unknownPractitionerIds,
  usersOf,
} from '../src/core/practitioners.ts'

it('loads the seeded practitioners, and every concept id they use exists', () => {
  expect(practitioners.length).toBeGreaterThanOrEqual(5)
  for (const p of practitioners) {
    expect(unknownPractitionerIds(p, concepts)).toEqual([])
    expect(conceptsOf(p).length).toBeLessThanOrEqual(8)
    for (const x of p.practices) expect(x.source.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  }
})

it('rejects an unknown concept id or a folder mismatch, naming the file', () => {
  const yaml = (id: string, concept: string) =>
    `id: ${id}\nkind: person\nname: A\nhandle: a\navenue: b\nblurb: c\npractices:\n  - name: n\n    why: w\n    concepts: [${concept}]\n    source: { url: https://example.com, date: 2026-01-01 }\npath: [${concept}]\nlastReviewed: 2026-01-01\n`
  const file = '/content/practitioners/a/practitioner.yaml'
  expect(buildPractitioners({ [file]: yaml('a', 'swarm-vs-single') }, concepts)).toHaveLength(1)
  expect(() => buildPractitioners({ [file]: yaml('a', 'no-such-concept') }, concepts)).toThrow(
    /practitioners\/a.*\n.*no-such-concept/,
  )
  expect(() => buildPractitioners({ [file]: yaml('b', 'swarm-vs-single') })).toThrow(/folder/)
})

it('buildPeopleRing is deterministic and puts everyone on the ellipse', () => {
  const ring = { cx: 100, cy: 50, rx: 80, ry: 40 }
  const a = buildPeopleRing(['x', 'y', 'z'], ring)
  expect(a).toEqual(buildPeopleRing(['x', 'y', 'z'], ring))
  expect(a[0]).toMatchObject({ id: 'x', x: 100, y: 10 })
  for (const s of a) expect(((s.x - 100) / 80) ** 2 + ((s.y - 50) / 40) ** 2).toBeCloseTo(1)
})

it('usersOf finds everyone who uses a concept', () => {
  const ids = usersOf(practitioners, 'sandboxed-code-execution').map((p) => p.id)
  expect(ids).toContain('simon-willison')
  expect(ids).toContain('armin-ronacher')
})
