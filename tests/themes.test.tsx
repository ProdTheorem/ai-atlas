// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { cleanup, render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { Sidebar } from '../src/ui/Sidebar.tsx'
import { applyTheme, initialTheme, THEME_KEY, THEME_TOKENS, THEMES } from '../src/ui/themes.ts'
import { CATEGORIES } from '../src/core/schema.ts'

const css = readFileSync('src/ui/themes.css', 'utf8')
const block = (id: string) =>
  new RegExp(`\\[data-theme='${id}'\\]\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? ''

afterEach(cleanup)
beforeEach(() => {
  window.matchMedia = ((q: string) => ({ matches: false, media: q })) as typeof window.matchMedia
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

it('every theme defines the full token set, including one colour per area', () => {
  for (const t of THEMES) {
    const defined = new Set([...block(t.id).matchAll(/--([\w-]+):/g)].map((m) => m[1]))
    expect(
      THEME_TOKENS.filter((k) => !defined.has(k)),
      t.id,
    ).toEqual([])
  }
  for (const c of CATEGORIES) expect(THEME_TOKENS).toContain(`area-${c}`)
})

it('area colours differ within each theme, and no theme has glow or shadows', () => {
  for (const t of THEMES) {
    const cols = [...block(t.id).matchAll(/--area-[\w-]+:\s*(#[0-9a-f]+)/g)].map((m) => m[1])
    expect(new Set(cols).size).toBe(CATEGORIES.length)
  }
  expect(css.replace(/\/\*.*?\*\//gs, '')).not.toMatch(/shadow|blur|glow/i)
})

it('a first visit on a light-mode system gets Paper atlas', () => {
  window.matchMedia = ((q: string) => ({ matches: true, media: q })) as typeof window.matchMedia
  expect(initialTheme()).toBe('paper')
})

it('Refined is the default, and a saved choice wins and is applied', () => {
  expect(initialTheme()).toBe('refined')
  applyTheme('dusk', true)
  expect(localStorage.getItem(THEME_KEY)).toBe('dusk')
  expect(document.documentElement.dataset.theme).toBe('dusk')
  expect(initialTheme()).toBe('dusk')
})

it('the sidebar switcher changes the theme and remembers it', () => {
  render(
    <MemoryRouter>
      <Sidebar concepts={new Map()} />
    </MemoryRouter>,
  )
  expect(document.documentElement.dataset.theme).toBe('refined')
  fireEvent.click(screen.getByRole('button', { name: 'Paper atlas' }))
  expect(document.documentElement.dataset.theme).toBe('paper')
  expect(localStorage.getItem(THEME_KEY)).toBe('paper')
  expect(screen.getByRole('button', { name: 'Paper atlas' }).getAttribute('aria-pressed')).toBe(
    'true',
  )
})
