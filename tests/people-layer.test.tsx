// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { concepts, practitioners, scenes } from '../src/core/content.ts'
import { conceptsOf, usersOf } from '../src/core/practitioners.ts'
import { App } from '../src/ui/App.tsx'

afterEach(cleanup)
beforeEach(() => {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce'),
    media: q,
  })) as typeof window.matchMedia
})
const at = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )

it('the layer toggle and sidebar link show practitioners on the ring', () => {
  at('/')
  expect(screen.queryByTestId('people-layer')).toBeNull()
  fireEvent.click(screen.getByTestId('layer-people'))
  for (const p of practitioners) expect(screen.getByTestId(`person-${p.id}`)).toBeTruthy()
  cleanup()
  at('/')
  fireEvent.click(screen.getByTestId('side-people'))
  expect(screen.getByTestId('people-layer')).toBeTruthy()
})

it('clicking a practitioner draws lines to its concepts and opens the panel with a Learn like path', () => {
  at('/?layer=people')
  const simon = practitioners.find((p) => p.id === 'simon-willison')!
  fireEvent.click(screen.getByTestId('person-simon-willison'))
  expect(screen.getAllByTestId('people-line')).toHaveLength(Math.min(8, conceptsOf(simon).length))
  const panel = screen.getByRole('complementary', { name: 'Simon Willison' })
  expect(within(panel).getByText(simon.practices[0].name)).toBeTruthy()
  expect(within(panel).getByText('Learn like Simon Willison')).toBeTruthy()
  expect(within(screen.getByTestId('learn-like')).getAllByRole('listitem')).toHaveLength(
    simon.path.length,
  )
})

it('clicking a concept in the people layer draws lines to everyone who uses it', () => {
  at('/?layer=people')
  fireEvent.click(screen.getByTestId('pconcept-sandboxed-code-execution'))
  expect(screen.getAllByTestId('people-line')).toHaveLength(
    usersOf(practitioners, 'sandboxed-code-execution').length,
  )
})

it('lit concept labels close together do not share a line', () => {
  at('/?layer=people&who=simon-willison')
  const y = (id: string) =>
    screen.getByTestId(`pconcept-${id}`).querySelector('text')!.getAttribute('y')
  expect(y('sandboxed-code-execution')).not.toBe(y('least-privilege-tools'))
})
