// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { parseConcept } from '../src/core/schema.ts'
import { App } from '../src/ui/App.tsx'

afterEach(cleanup)
const page = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )
const base = {
  id: 'x',
  title: 'X',
  takeaway: 't',
  category: 'models',
  level: 'intro',
  links: [],
  sources: [],
  lastReviewed: '2026-12-17',
}

it('learning fields are optional', () => {
  expect(parseConcept(base, 'x').check).toBeUndefined()
  expect(() => parseConcept({ ...base, check: { question: 'q' } }, 'x')).toThrow(/check.answer/)
})

it('check.wrong is optional and validated', () => {
  const ck = { question: 'q', answer: 'a' }
  expect(
    parseConcept({ ...base, check: { ...ck, wrong: [{ text: 'w', why: 'y' }] } }, 'x').check?.wrong,
  ).toHaveLength(1)
  expect(() => parseConcept({ ...base, check: { ...ck, wrong: [{ text: 'w' }] } }, 'x')).toThrow()
})

it('prediction is revealed in the results table, with the check answer hidden', () => {
  page('/c/swarm-vs-single')
  expect(screen.getByText('A real case')).toBeTruthy()
  expect(screen.getByTestId('check-choices').querySelectorAll('button').length).toBeGreaterThan(1)
  fireEvent.click(screen.getByLabelText(/^About the same/))
  fireEvent.click(screen.getByTestId('lock-in'))
  const step = screen.getByRole('button', { name: 'Step forward' })
  for (let i = 0; i < 200 && !(step as HTMLButtonElement).disabled; i++) fireEvent.click(step)
  fireEvent.click(screen.getByTestId('continue')) // to Result: the reveal plays there
  expect(screen.getByTestId('prediction-row').textContent).toMatch(
    /You picked About the same.*actual/,
  )
})

it('falls back to a generic prompt when a concept has none', () => {
  const c = concepts.get('swarm-vs-single')!
  concepts.set(c.id, { ...c, predict: undefined, example: undefined, check: undefined })
  try {
    page('/c/swarm-vs-single')
    expect(screen.getByTestId('predict').textContent).toMatch(/which lane will do better on time/)
    expect(screen.queryByText('A real case')).toBeNull()
  } finally {
    concepts.set(c.id, c)
  }
})
