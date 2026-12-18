// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { App } from '../src/ui/App.tsx'
import { toResult } from './stepper.ts'

afterEach(cleanup)
const page = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )

it('seed and knobs in the URL are restored on load', () => {
  page('/c/semantic-cache?seed=7&strictness=9')
  expect((screen.getByLabelText(/Run #/) as HTMLInputElement).value).toBe('7')
  expect((screen.getByLabelText(/Similarity threshold/) as HTMLInputElement).value).toBe('9')
})

it("every lesson has a 'Watch for' list", () => {
  for (const c of concepts.values()) expect(c.lesson, c.id).toMatch(/# Watch for\n\n- /)
})

it('glossary and the 20-seed summary appear', () => {
  page('/c/semantic-cache')
  toResult()
  expect(screen.getByText('Metric glossary')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /Run 20 seeds/ }))
  expect(screen.getByTestId('many-seeds')).toBeTruthy()
})
