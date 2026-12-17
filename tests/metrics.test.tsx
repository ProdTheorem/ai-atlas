// @vitest-environment jsdom
// #48: optional latency and quality metrics, and the Difference column's better/worse colouring.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { concepts, scenes } from '../src/core/content.ts'
import { METRIC_BETTER, metricsOf, simulate } from '../src/core/scene.ts'
import { App } from '../src/ui/App.tsx'

afterEach(cleanup)

it('latency and quality are absent unless an event adds them', () => {
  expect(metricsOf([{ t: 1, kind: 'work', metrics: { cost: 1 } }])).toEqual({
    ticks: 1,
    cost: 1,
    rework: 0,
    defectsCaught: 0,
  })
  const m = metricsOf([
    { t: 0, kind: 'work', metrics: { latency: 500 } },
    { t: 1, kind: 'done', metrics: { latency: 250, quality: 1 } },
  ])
  expect([m.latency, m.quality]).toEqual([750, 1])
  expect(simulate(scenes.get('swarm-vs-single')!, 1).single.metrics.latency).toBeUndefined()
  expect(METRIC_BETTER.latency).toBe('lower')
  expect(METRIC_BETTER.quality).toBe('higher')
})

it('the Difference column colours each metric by its better direction', () => {
  render(
    <MemoryRouter initialEntries={['/c/small-vs-large-model?seed=1&difficulty=10&gap=5']}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )
  const bar = screen.getByLabelText('Playback progress')
  fireEvent.change(bar, { target: { value: bar.getAttribute('max') } })
  // The small model is faster (lower latency: better), cheaper, and wrong more on hard tasks (worse).
  expect(screen.getByTestId('diff-latency').className).toBe('diff-better')
  expect(screen.getByTestId('diff-cost').className).toBe('diff-better')
  expect(screen.getByTestId('diff-quality').className).toBe('diff-worse')
})
