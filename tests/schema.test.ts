import { describe, expect, it } from 'vitest'
import { buildRegistry } from '../src/core/registry.ts'
import { parseConcept } from '../src/core/schema.ts'

const valid = {
  id: 'demo',
  title: 'Demo',
  takeaway: 'A takeaway.',
  category: 'orchestration',
  level: 'core',
  links: [{ to: 'other', rel: 'builds-on' }],
  sources: [{ url: 'https://example.com', author: 'A', date: '2026-05-01' }],
  lastReviewed: '2026-12-15',
}

describe('concept schema (AC-6)', () => {
  it('accepts a valid concept', () => {
    expect(parseConcept(valid, 'demo.yaml').id).toBe('demo')
  })

  it.each([
    ['takeaway', { ...valid, takeaway: undefined }],
    ['level', { ...valid, level: 'expert' }],
    ['sources.0.url', { ...valid, sources: [{ ...valid.sources[0], url: 'nope' }] }],
  ])('names the bad field: %s', (field, data) => {
    expect(() => parseConcept(data, 'demo.yaml')).toThrow(`field "${field}"`)
  })

  it('rejects an id that does not match its folder', () => {
    const yaml =
      'id: wrong\ntitle: T\ntakeaway: T\ncategory: safety\nlevel: intro\nlinks: []\nsources: []\nlastReviewed: 2026-12-15\n'
    expect(() => buildRegistry({ '/content/concepts/right/concept.yaml': yaml }, {})).toThrow(
      'field "id"',
    )
  })

  it('every real concept folder is valid', async () => {
    const { concepts } = await import('../src/core/content.ts') // throws, naming the field, if any file is invalid
    expect(concepts.size).toBeGreaterThan(0)
  })
})
