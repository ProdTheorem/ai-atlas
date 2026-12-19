// @vitest-environment jsdom
// Issues #134 and #135: next-lesson logic, Check scoring, track progress and Continue, lesson pacing.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { checkChoices, scoreCheck } from '../src/core/check.ts'
import { concepts, goals, scenes, tracks } from '../src/core/content.ts'
import { nextUnfinished, pickReasons, trackConcepts } from '../src/core/tracks.ts'
import { App } from '../src/ui/App.tsx'
import { progressStore } from '../src/ui/progress.ts'

beforeEach(() => {
  localStorage.clear()
  progressStore.reset()
})
afterEach(cleanup)
const page = (url: string | { pathname: string; state?: unknown }) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )

it('nextUnfinished: first not-done after the current, else before it, else none', () => {
  const order = ['a', 'b', 'c', 'd']
  const done =
    (...d: string[]) =>
    (id: string) =>
      d.includes(id)
  expect(nextUnfinished(order, done())).toBe('a')
  expect(nextUnfinished(order, done('a'), 'a')).toBe('b')
  expect(nextUnfinished(order, done('c'), 'b')).toBe('d')
  expect(nextUnfinished(order, done('c', 'd'), 'b')).toBe('a') // wraps back to a skipped one
  expect(nextUnfinished(order, done('a', 'b', 'c', 'd'), 'b')).toBeUndefined()
  expect(nextUnfinished(order, done('a', 'b', 'c'))).toBe('d')
})

it('pickReasons lists the answers that point at the recommended track', () => {
  expect(pickReasons([0, 0, 0], 'ai-assisted-developer')).toEqual([
    'Writing and reviewing code',
    'It ships code nobody checked',
    'Agents doing real work on my own repo',
  ])
  expect(pickReasons([undefined, 3], 'model-cost-specialist')).toEqual(['The bill and the latency'])
})

it('Check: choices are stable, contain exactly one right answer; scoring marks it', () => {
  const pool = [
    { id: 'a', category: 'x', answer: 'A1' },
    { id: 'b', category: 'x', answer: 'B1' },
    { id: 'c', category: 'y', answer: 'C1' },
    { id: 'me', category: 'x', answer: 'mine' },
  ]
  const ch = checkChoices('me', 'x', 'mine', pool)
  expect(ch).toHaveLength(3)
  expect(ch.filter((c) => c.right).map((c) => c.text)).toEqual(['mine'])
  expect(ch.map((c) => c.text)).not.toContain('C1') // same area first
  expect(checkChoices('me', 'x', 'mine', pool)).toEqual(ch)
  const right = ch.findIndex((c) => c.right)
  expect(scoreCheck(ch, right).right).toBe(true)
  expect(scoreCheck(ch, (right + 1) % 3).right).toBe(false)
  const own = checkChoices('me', 'x', 'mine', pool, 2, [{ text: 'bad', why: 'because' }])
  expect(own.map((c) => c.text).sort()).toEqual(['bad', 'mine']) // own wrong choices replace the pool
  expect(
    scoreCheck(
      own,
      own.findIndex((c) => !c.right),
    ).feedback,
  ).toContain('because')
  expect(checkChoices('me', 'x', 'mine', [pool[3]])).toEqual([]) // no distractors: caller falls back
})

it('track page: n of N, Continue to the first unfinished lesson, checks on done lessons', () => {
  const t = tracks[0]
  const ids = trackConcepts(t, goals).filter((i) => concepts.has(i))
  page(`/tracks/${t.id}`)
  expect(screen.getByTestId('track-meter').textContent).toContain(`0 of ${ids.length}`)
  expect(
    screen.getByRole('link', { name: new RegExp(`^Start: ${concepts.get(ids[0])!.title}`) }),
  ).toBeTruthy()
  cleanup()
  progressStore.finish(ids[0])
  page(`/tracks/${t.id}`)
  expect(screen.getByTestId('track-meter').textContent).toContain(`1 of ${ids.length}`)
  expect(
    screen.getByRole('link', { name: new RegExp(`^Continue: ${concepts.get(ids[1])!.title}`) }),
  ).toBeTruthy()
  expect(screen.getAllByRole('img', { name: 'Done' })).toHaveLength(1)
})

it('track cards show progress; the picker recommends and says why', () => {
  page('/tracks')
  expect(screen.getAllByTestId('track-meter')).toHaveLength(tracks.length)
  const picker = screen.getByRole('region', { name: 'Help me choose' })
  for (const label of [
    'Writing and reviewing code',
    'It ships code nobody checked',
    'Agents doing real work on my own repo',
  ])
    fireEvent.click(within(picker).getByRole('radio', { name: label }))
  expect(within(picker).getByRole('status').textContent).toContain('It matches: Writing')
  expect(screen.getByText('Recommended for you')).toBeTruthy()
})

it('a lesson opened from a track ends with "Next in <track>"; N goes there', () => {
  const t = tracks[0]
  const ids = trackConcepts(t, goals).filter((i) => concepts.has(i))
  page({ pathname: `/c/${ids[0]}`, state: { track: t.id } })
  const stepper = () => screen.queryByTestId('continue') as HTMLButtonElement | null
  for (let i = 0; i < 12 && stepper(); i++) {
    const skip = screen.queryByTestId('skip-end')
    if (skip && !(skip as HTMLButtonElement).disabled) fireEvent.click(skip)
    if (stepper()!.disabled) break
    fireEvent.click(stepper()!)
  }
  const next = screen.getByTestId('next-step')
  expect(next.textContent).toContain(`Next in ${t.title}`)
  expect(next.textContent).toContain(concepts.get(ids[1])!.title)
})

it('Watch: Skip to end finishes the run, and the picked answer is shown as a beat', () => {
  page('/c/swarm-vs-single')
  fireEvent.click(screen.getByTestId('continue')) // hook -> predict
  fireEvent.click(screen.getByLabelText(/^About the same/))
  fireEvent.click(screen.getByTestId('lock-in'))
  expect(screen.getByTestId('pick-beat').textContent).toContain('Locked in')
  fireEvent.click(screen.getByTestId('skip-end'))
  expect(screen.getByTestId('status').textContent).toBe('Finished')
  expect(screen.getByTestId('live').textContent).toMatch(/^Finished\./)
  fireEvent.click(screen.getByTestId('continue')) // -> result
  expect(screen.getByTestId('live').textContent).toBe('') // stale status cleared
  const chip = screen.getByTestId('outcome-chip').textContent!
  expect(chip).not.toMatch(/\.\./)
  expect(chip).not.toMatch(/\.;/)
  expect(screen.getByTestId('prediction-row')).toBeTruthy()
})

it('Check: a wrong pick shows the right answer; a right pick confirms', () => {
  page('/c/swarm-vs-single')
  for (let i = 0; i < 8 && !screen.queryByRole('heading', { name: 'Check' }); i++) {
    const skip = screen.queryByTestId('skip-end')
    if (skip && !(skip as HTMLButtonElement).disabled) fireEvent.click(skip)
    fireEvent.click(screen.getByTestId('continue'))
  }
  const box = screen.getByTestId('check-choices')
  const buttons = within(box).getAllByRole('button')
  fireEvent.click(buttons[0])
  expect(screen.getByText(/Right\.|Not quite/)).toBeTruthy()
  expect(box.querySelector('.check-choice.right')).toBeTruthy()
})

it('Predict: a pick only selects until Lock in; Watch ending focuses Continue; header links Sources', () => {
  page('/c/swarm-vs-single')
  fireEvent.click(screen.getByTestId('continue')) // hook -> predict
  const lock = screen.getByTestId('lock-in') as HTMLButtonElement
  expect(lock.disabled).toBe(true)
  fireEvent.click(screen.getByLabelText(/^About the same/))
  expect(lock.disabled).toBe(false)
  expect(screen.getByTestId('predict').closest('.step')?.hasAttribute('hidden')).toBe(false)
  fireEvent.click(lock)
  fireEvent.click(screen.getByTestId('skip-end'))
  expect(document.activeElement).toBe(screen.getByTestId('continue'))
  expect(screen.getByTestId('sources-link').textContent).toMatch(
    /^Sources \(\d+\) · Related \(\d+\)$/,
  )
})
