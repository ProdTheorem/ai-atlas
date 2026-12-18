// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { AboutPage } from '../src/ui/AboutPage.tsx'
import { Comparison } from '../src/ui/Comparison.tsx'
import { Sidebar } from '../src/ui/Sidebar.tsx'
import { site } from '../src/ui/site.ts'

afterEach(cleanup)
describe('About page (#143)', () => {
  it('shows computed counts, CI text, the lesson folder and no invented name', () => {
    render(
      <MemoryRouter>
        <AboutPage />
      </MemoryRouter>,
    )
    expect(__TEST_COUNT__).toBeGreaterThan(100)
    expect(__LESSON_COUNT__).toBeGreaterThan(10)
    const nums = screen.getByTestId('about-numbers').textContent ?? ''
    expect(nums).toContain(String(__TEST_COUNT__))
    expect(nums).toContain(String(__LESSON_COUNT__))
    expect(screen.getByTestId('about-ci').textContent).toMatch(/lint.*type-check.*build.*test/i)
    expect(screen.getByTestId('about-folder').textContent).toContain('scene.ts')
    expect(site.author).toBeNull()
    expect(screen.queryByTestId('about-author')).toBeNull()
  })
  it('is linked from the sidebar footer', () => {
    render(
      <MemoryRouter>
        <Sidebar concepts={new Map()} />
      </MemoryRouter>,
    )
    expect(screen.getByTestId('side-about').getAttribute('href')).toBe('/about')
  })
})

describe('lesson alive from the first second (#144)', () => {
  it('Predict never fades in and the idle cost counter explains itself', () => {
    const css = readFileSync('src/ui/motion.css', 'utf8')
    expect(css).toMatch(/\.step-predict:not\(\[hidden\]\)[\s\S]*?animation: none/)
    const src = readFileSync('src/ui/Comparison.tsx', 'utf8')
    expect(src).toContain('step step-predict')
    expect(src).toContain('Cost counts up here once you press Start.')
    expect(Comparison).toBeTypeOf('function')
  })
})
