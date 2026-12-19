// Pure: role-based Tracks (issue #119) from content/tracks/<id>/track.yaml. A track reuses goal
// paths as its sections and adds extra lessons only where the goals don't cover the role.
import { parse as parseYaml } from 'yaml'
import { goalConcepts, STAGES, type Goal, type Stage } from './goals.ts'
import { ConceptError, parseTrack, type Category, type Track } from './schema.ts'

export type { Track }

/** One section of a track: a goal's path or the track's own extras, split into stages. */
export type TrackSection = {
  title: string
  goal?: string
  aim?: string
  stages: { stage: Stage; title: string; ids: string[] }[]
}

const stageTitle = (s: Stage) => s[0].toUpperCase() + s.slice(1)
const folderOf = (path: string) => path.match(/tracks\/([^/]+)\/[^/]+$/)?.[1]

/**
 * The track's sections in order. A lesson shows only the first time it appears, so goals that share
 * lessons don't repeat them; sections and stages left empty are dropped.
 */
export function trackSections(t: Track, goals: readonly Goal[]): TrackSection[] {
  const seen = new Set<string>()
  const fresh = (ids: string[]) => ids.filter((id) => !seen.has(id) && (seen.add(id), true))
  return t.sections
    .map((s): TrackSection => {
      const g = 'goal' in s ? goals.find((x) => x.id === s.goal) : undefined
      const path = 'goal' in s ? g?.path : s
      return {
        title: 'goal' in s ? (g?.title ?? s.goal) : s.title,
        goal: 'goal' in s ? s.goal : undefined,
        aim: g?.aim,
        stages: STAGES.map((stage) => ({
          stage,
          title: stageTitle(stage),
          ids: fresh(path?.[stage] ?? []),
        })).filter((x) => x.ids.length),
      }
    })
    .filter((s) => s.stages.length)
}

/** Every lesson on the track, once, in order. */
export const trackConcepts = (t: Track, goals: readonly Goal[]) =>
  trackSections(t, goals).flatMap((s) => s.stages.flatMap((x) => x.ids))

/** Rough reading time: a lesson (scene, predict, takeaway) takes about this long. */
export const MINUTES_PER_LESSON = 8

/** "about 40 min" under an hour, else hours to the nearest half. */
export function roughTime(lessons: number): string {
  const min = lessons * MINUTES_PER_LESSON
  if (min < 60) return `about ${min} min`
  return `about ${Math.round(min / 30) / 2} h`
}

/** Lesson count, rough time and the areas the track covers, most lessons first. */
export function trackStats(
  t: Track,
  goals: readonly Goal[],
  concepts: ReadonlyMap<string, { category: Category }>,
) {
  const ids = trackConcepts(t, goals).filter((id) => concepts.has(id))
  const count = new Map<Category, number>()
  for (const id of ids) {
    const c = concepts.get(id)!.category
    count.set(c, (count.get(c) ?? 0) + 1)
  }
  const areas = [...count].sort((a, b) => b[1] - a[1]).map(([c]) => c)
  return { lessons: ids.length, time: roughTime(ids.length), areas }
}

/**
 * Unknown goal and concept ids, a goal used twice, extras that repeat a lesson already in one of
 * the track's goals (they'd never show), and extras listed twice.
 */
export function trackProblems(
  t: Track,
  goals: readonly Goal[],
  concepts: ReadonlyMap<string, unknown>,
): string[] {
  const used = t.sections.flatMap((s) => ('goal' in s ? [s.goal] : []))
  const inGoals = new Set(
    used.flatMap((id) => {
      const g = goals.find((x) => x.id === id)
      return g ? goalConcepts(g) : []
    }),
  )
  const extras = t.sections.flatMap((s) => ('goal' in s ? [] : STAGES.flatMap((x) => s[x])))
  return [
    ...used.filter((id) => !goals.some((g) => g.id === id)).map((id) => `unknown goal id: ${id}`),
    ...used.filter((id, i) => used.indexOf(id) !== i).map((id) => `goal listed twice: ${id}`),
    ...extras.filter((id) => !concepts.has(id)).map((id) => `unknown concept id: ${id}`),
    ...extras.filter((id) => inGoals.has(id)).map((id) => `concept already in a goal: ${id}`),
    ...extras
      .filter((id, i) => extras.indexOf(id) !== i)
      .map((id) => `concept listed twice: ${id}`),
  ]
}

/**
 * yamlFiles maps ".../tracks/<id>/track.yaml" to file text. The id must match the folder and, when
 * `goals` and `concepts` are given, every id must exist. Sorted by `order`.
 */
export function buildTracks(
  yamlFiles: Record<string, string>,
  goals?: readonly Goal[],
  concepts?: ReadonlyMap<string, unknown>,
): Track[] {
  return Object.entries(yamlFiles)
    .map(([path, text]) => {
      const t = parseTrack(parseYaml(text), path)
      const folder = folderOf(path)
      if (t.id !== folder)
        throw new ConceptError(
          `Invalid ${path}\n  field "id": "${t.id}" must match folder "${folder}"`,
        )
      const bad = goals && concepts ? trackProblems(t, goals, concepts) : []
      if (bad.length) throw new ConceptError(`Invalid ${path}\n  ${bad.join('\n  ')}`)
      return t
    })
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
}

/** "Help me choose": three short questions; each option nudges one or two tracks. */
export const PICKER: {
  id: string
  question: string
  options: { label: string; tracks: string[]; only?: boolean }[]
}[] = [
  {
    id: 'day',
    question: 'What fills most of your day?',
    options: [
      { label: 'Writing and reviewing code', tracks: ['ai-assisted-developer'] },
      { label: 'Building AI features or agents', tracks: ['agent-builder'] },
      { label: 'Testing, QA or keeping things running', tracks: ['eval-reliability-engineer'] },
      { label: 'Security, review or policy', tracks: ['ai-safety-engineer'] },
      { label: 'Platform, infrastructure or budget', tracks: ['model-cost-specialist'] },
      // `only`: this answer decides on its own, whatever the other questions say.
      { label: 'New to AI engineering?', tracks: ['first-hour'], only: true },
    ],
  },
  {
    id: 'worry',
    question: 'What worries you most about AI at work?',
    options: [
      {
        label: 'It ships code nobody checked',
        tracks: ['ai-assisted-developer', 'eval-reliability-engineer'],
      },
      { label: 'It gets keys, data or tools it shouldn’t', tracks: ['ai-safety-engineer'] },
      {
        label: 'Quality drifts and nobody notices',
        tracks: ['eval-reliability-engineer', 'model-cost-specialist'],
      },
      { label: 'The bill and the latency', tracks: ['model-cost-specialist'] },
      { label: 'My agent falls over in production', tracks: ['agent-builder'] },
    ],
  },
  {
    id: 'next',
    question: 'What would you like to have built in a month?',
    options: [
      { label: 'Agents doing real work on my own repo', tracks: ['ai-assisted-developer'] },
      { label: 'An agent or AI feature people use', tracks: ['agent-builder'] },
      { label: 'An eval suite that gates releases', tracks: ['eval-reliability-engineer'] },
      { label: 'Guardrails and review rules for agents', tracks: ['ai-safety-engineer'] },
      { label: 'A cheaper, faster model setup', tracks: ['model-cost-specialist'] },
    ],
  },
]

/** The first question counts double: what you do daily says most about your role. */
const WEIGHTS = [2, 1, 1]

/**
 * Recommends a track from the picked option index per question (undefined = not answered yet).
 * Returns undefined until all questions are answered; ties go to the track listed first.
 */
export function recommendTrack(
  answers: readonly (number | undefined)[],
  order: readonly string[],
): string | undefined {
  if (PICKER.some((_, i) => answers[i] === undefined)) return undefined
  const first = PICKER[0].options[answers[0]!]
  if (first?.only && order.includes(first.tracks[0])) return first.tracks[0]
  const score = new Map(order.map((id) => [id, 0]))
  PICKER.forEach((q, i) => {
    for (const id of q.options[answers[i]!]?.tracks ?? [])
      if (score.has(id)) score.set(id, score.get(id)! + WEIGHTS[i])
  })
  return order.reduce((best, id) => (score.get(id)! > score.get(best)! ? id : best), order[0])
}

/** The anchor a goal's section gets on a track page, e.g. `goal-coding-agents`. */
export const goalAnchor = (goal: string) => `goal-${goal}`

/**
 * Where an old `/goal/<id>` link should land (issue #123): the first track whose page shows that
 * goal as a section, at the goal's anchor. Undefined when no track shows it.
 */
export function trackForGoal(
  goal: string,
  tracks: readonly Track[],
  goals: readonly Goal[],
): { track: string; anchor: string } | undefined {
  const t = tracks.find((t) => trackSections(t, goals).some((s) => s.goal === goal))
  return t && { track: t.id, anchor: goalAnchor(goal) }
}

/**
 * The next lesson to do in `order`: the first not-done one after `after`, else the first not-done
 * one before it (so a reader who skipped ahead is still led back). Undefined when all are done.
 */
export function nextUnfinished(
  order: readonly string[],
  isDone: (id: string) => boolean,
  after?: string,
): string | undefined {
  const i = after ? order.indexOf(after) : -1
  return (
    order.slice(i + 1).find((id) => !isDone(id)) ?? order.find((id) => !isDone(id) && id !== after)
  )
}

/** Done and total lessons of a track (only lessons that exist). */
export function trackProgress(
  t: Track,
  goals: readonly Goal[],
  concepts: ReadonlyMap<string, unknown>,
  isDone: (id: string) => boolean,
) {
  const ids = trackConcepts(t, goals).filter((id) => concepts.has(id))
  return { done: ids.filter(isDone).length, total: ids.length, ids }
}

/** The picked options that point at `trackId`, as short reasons for "why this track". */
export function pickReasons(answers: readonly (number | undefined)[], trackId: string): string[] {
  return PICKER.flatMap((q, i) => {
    const o = answers[i] === undefined ? undefined : q.options[answers[i]!]
    return o?.tracks.includes(trackId) ? [o.label] : []
  })
}
