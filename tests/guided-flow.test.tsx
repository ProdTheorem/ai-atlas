// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { concepts, paths, scenes } from '../src/core/content.ts'
import { App } from '../src/ui/App.tsx'

afterEach(cleanup)
const page = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )

it('shows the next stop on a path, and only "Back to map" off a path', () => {
  const [first, second] = paths[0].ids
  page(`/c/${first}`)
  expect(screen.getByTestId('next-step').textContent).toContain(concepts.get(second)!.title)
  cleanup()
  const off = [...concepts.keys()].find((id) => !paths.some((p) => p.ids.includes(id)))!
  page(`/c/${off}`)
  const next = screen.getByTestId('next-step')
  expect(next.textContent).not.toContain('Next on this path')
  expect(next.textContent).toContain('Back to map')
})

it('map filters and view come from the URL and survive a round trip', () => {
  page('/?view=list&level=intro')
  expect(screen.getByRole('button', { name: 'intro' }).getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(screen.getByTestId('concept-list').querySelector('a')!)
  fireEvent.click(screen.getAllByText(/Back to map/)[0])
  expect(screen.getByTestId('concept-list')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'intro' }).getAttribute('aria-pressed')).toBe('true')
})
