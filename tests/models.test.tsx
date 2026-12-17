// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { parseConcept } from '../src/core/schema.ts'
import { ModelsGuide } from '../src/ui/ModelsGuide.tsx'
import { Constellation } from '../src/ui/Constellation.tsx'
import { buildRegistry } from '../src/core/registry.ts'

const base = {
  id: 'd',
  title: 'D',
  takeaway: 't',
  category: 'safety',
  level: 'core',
  links: [],
  sources: [],
  lastReviewed: '2026-12-17',
}

afterEach(cleanup)
describe('models hint', () => {
  it('is optional but validated', () => {
    expect(parseConcept(base, 'd').models).toBeUndefined()
    expect(
      parseConcept({ ...base, models: { tiers: ['small'], why: 'x' } }, 'd').models?.tiers,
    ).toEqual(['small'])
    expect(() => parseConcept({ ...base, models: { tiers: ['huge'], why: 'x' } }, 'd')).toThrow(
      'models.tiers',
    )
  })
  it('guide page lists tiers and lesson links', () => {
    render(
      <MemoryRouter>
        <ModelsGuide />
      </MemoryRouter>,
    )
    expect(screen.getByTestId('guide-frontier')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Router vs one big model' })).toBeTruthy()
  })
  it('tier filter hides untagged concepts in list view', () => {
    const y = (id: string, m: string) =>
      `id: ${id}\ntitle: ${id}\ntakeaway: t\ncategory: models\nlevel: core\nlinks: []\nsources: []\nlastReviewed: 2026-12-17\n${m}`
    const reg = buildRegistry(
      {
        'x/concepts/a/concept.yaml': y('a', 'models:\n  tiers: [small]\n  why: w\n'),
        'x/concepts/b/concept.yaml': y('b', ''),
      },
      {},
    )
    render(
      <MemoryRouter>
        <Constellation concepts={reg} />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByText('List view'))
    expect(screen.getByTestId('concept-list').querySelectorAll('li').length).toBe(2)
    fireEvent.click(screen.getByTestId('tier-small'))
    expect(screen.getByTestId('concept-list').querySelectorAll('li').length).toBe(1)
  })
})
