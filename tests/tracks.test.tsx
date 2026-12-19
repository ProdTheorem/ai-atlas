// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { concepts, goals, paths, scenes, tracks } from '../src/core/content.ts'
import {
  PICKER,
  buildTracks,
  recommendTrack,
  roughTime,
  trackConcepts,
  trackProblems,
  trackSections,
  trackStats,
} from '../src/core/tracks.ts'
import { App } from '../src/ui/App.tsx'

afterEach(cleanup)
beforeEach(() => {
  localStorage.clear()
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce'),
    media: q,
  })) as typeof window.matchMedia
})
const TRACKS = [
  'ai-assisted-developer',
  'agent-builder',
  'eval-reliability-engineer',
  'ai-safety-engineer',
  'model-cost-specialist',
  'first-hour',
]

it('loads the tracks in order; every goal and concept id exists and every goal is used', () => {
  expect(tracks.map((t) => t.id)).toEqual(TRACKS)
  for (const t of tracks) {
    expect(trackProblems(t, goals, concepts)).toEqual([])
    const ids = trackConcepts(t, goals)
    expect(new Set(ids).size).toBe(ids.length)
    expect(trackSections(t, goals)[0].stages[0].title).toBe('Novice')
  }
  const used = new Set(
    tracks.flatMap((t) => t.sections.flatMap((s) => ('goal' in s ? [s.goal] : []))),
  )
  expect(goals.filter((g) => !used.has(g.id))).toEqual([])
  // The old Paths content lives on inside the tracks.
  const all = new Set(tracks.flatMap((t) => trackConcepts(t, goals)))
  expect(paths.flatMap((p) => p.ids).filter((id) => !all.has(id))).toEqual([])
})

it('rejects unknown ids, repeats and folder mismatches, naming the file', () => {
  const yaml = (id: string, sections: string) =>
    `id: ${id}\ntitle: T\norder: 1\nrole: R\noutcomes: [a, b]\nsections:\n${sections}`
  const file = '/content/tracks/a/track.yaml'
  const ok = '  - goal: choosing-models\n  - title: X\n    novice: [swarm-vs-single]\n'
  expect(buildTracks({ [file]: yaml('a', ok) }, goals, concepts)).toHaveLength(1)
  const bad = (s: string) => () => buildTracks({ [file]: yaml('a', s) }, goals, concepts)
  expect(bad('  - goal: no-such-goal\n')).toThrow(/tracks\/a.*\n.*unknown goal id: no-such-goal/)
  expect(bad('  - title: X\n    novice: [nope]\n')).toThrow(/unknown concept id: nope/)
  expect(bad('  - goal: choosing-models\n  - goal: choosing-models\n')).toThrow(/goal listed twice/)
  expect(bad('  - goal: choosing-models\n  - title: X\n    expert: [prompt-caching]\n')).toThrow(
    /already in a goal: prompt-caching/,
  )
  expect(bad('  - title: X\n    novice: [pass-at-k, pass-at-k]\n')).toThrow(/listed twice/)
  expect(() => buildTracks({ [file]: yaml('a', '  - wrong: 1\n') })).toThrow(/sections/)
  expect(() => buildTracks({ [file]: yaml('b', ok) })).toThrow(/folder/)
})

it('sections show a shared lesson once; stats count lessons, time and areas', () => {
  const dev = tracks[0]
  const [coding, background] = trackSections(dev, goals)
  expect(coding.goal).toBe('coding-agents')
  const codingIds = coding.stages.flatMap((s) => s.ids)
  expect(background.stages.flatMap((s) => s.ids).some((id) => codingIds.includes(id))).toBe(false)
  const s = trackStats(dev, goals, concepts)
  expect(s.lessons).toBe(trackConcepts(dev, goals).length)
  expect(s.areas.length).toBeGreaterThan(1)
  expect(roughTime(5)).toBe('about 40 min')
  expect(roughTime(20)).toBe('about 2.5 h')
})

it('Help me choose: recommends only when all three are answered; first answer weighs most', () => {
  expect(PICKER).toHaveLength(3)
  expect(recommendTrack([0, 0], TRACKS)).toBeUndefined()
  // Each role answered consistently picks its own track.
  TRACKS.forEach((id, i) =>
    expect(
      recommendTrack([i, PICKER[1].options.findIndex((o) => o.tracks[0] === id), i], TRACKS),
    ).toBe(id),
  )
  // Daily work counts double: model 2 beats safety 1 and developer 1.
  expect(recommendTrack([4, 1, 0], TRACKS)).toBe('model-cost-specialist')
  // Developer 2, eval 2: a tie goes to the track listed first.
  expect(recommendTrack([0, 2, 2], TRACKS)).toBe('ai-assisted-developer')
  // Every option names real tracks.
  for (const q of PICKER)
    for (const o of q.options) for (const t of o.tracks) expect(TRACKS).toContain(t)
})

it('the sidebar links Tracks; the page shows cards and the picker; a track page shows its goals', () => {
  render(
    <MemoryRouter initialEntries={['/tracks']}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  )
  const side = screen.getByRole('complementary', { name: 'Sidebar' })
  expect(within(side).getByRole('link', { name: 'Tracks' })).toBeTruthy()
  expect(within(side).queryByRole('link', { name: 'Paths' })).toBeNull()
  const main = screen.getByRole('main')
  expect(
    within(main)
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent),
  ).toEqual(['Not sure? Answer 3 questions', ...tracks.map((t) => t.title)])
  const picker = within(main).getByRole('region', { name: 'Help me choose' })
  for (const label of [
    'Writing and reviewing code',
    'It ships code nobody checked',
    'Agents doing real work on my own repo',
  ])
    fireEvent.click(within(picker).getByRole('radio', { name: label }))
  expect(within(picker).getByRole('status').textContent).toContain('AI-assisted developer')

  fireEvent.click(within(main).getByRole('link', { name: 'Agent builder' }))
  const path = screen.getByRole('list', { name: 'Track path' })
  const sections = within(path)
    .getAllByRole('heading', { level: 2 })
    .map((h) => h.textContent)
  expect(sections).toEqual([
    'Building agents',
    'Reliable delegation',
    'Personal agents',
    'Going further',
  ])
})
