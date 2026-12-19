// Decision cards (#159) and side-by-side compare (#169). Pure: built only from concept.yaml,
// lesson.md and the scene. A missing field gives a shorter card, never invented text.
import type { Concept } from './registry.ts'
import { METRIC_BETTER, simulate, type MetricName, type Scene } from './scene.ts'

export const DECISION_SEEDS = 10

export const METRIC_TEXT: Record<MetricName, string> = {
  ticks: 'Time (steps)',
  cost: 'Cost (units)',
  rework: 'Rework loops',
  defectsCaught: 'Defects caught',
  latency: 'Latency (ms)',
  quality: 'Quality (points)',
}

export type MetricRow = {
  name: MetricName
  label: string
  better: 'lower' | 'higher'
  without: number
  with: number
  /** Which lane did better on average, or tie. */
  winner: 'with' | 'without' | 'tie'
}

export type Decision = {
  id: string
  title: string
  verdict: string
  when: string[]
  whenNot: string[]
  failure?: { question: string; answer: string }
  watch: string[]
  /** The metric the lesson asks you to predict, else the scene's first shown metric. */
  key?: MetricRow
  metrics: MetricRow[]
  lanes?: { without: string; with: string }
  sources: Concept['sources']
}

/** Body of the first lesson section whose heading starts with `heading` (case ignored). */
export function lessonSection(lesson: string, heading: string): string {
  const parts = lesson.split(/^# /m)
  const hit = parts.find((p) => p.toLowerCase().startsWith(heading.toLowerCase()))
  return hit ? hit.slice(hit.indexOf('\n') + 1).trim() : ''
}

const NOT = /^(do not|don't|never|avoid|skip|not for|not worth|it is not)\b/i

/** Splits the "When to use / when not to" text into sentences for and against. */
export function splitWhen(text: string): { when: string[]; whenNot: string[] } {
  const sentences = text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((s) => s.trim())
    .filter(Boolean)
  return {
    when: sentences.filter((s) => !NOT.test(s)),
    whenNot: sentences.filter((s) => NOT.test(s)),
  }
}

const round = (n: number) => Math.round(n * 10) / 10

/** Average metrics per role over seeds 1..DECISION_SEEDS at the scene's default knobs. */
export function sceneMetrics(scene: Scene | undefined): MetricRow[] {
  if (!scene?.roles) return []
  const { without, with: w } = scene.roles
  const sum: Record<'without' | 'with', Partial<Record<MetricName, number>>> = {
    without: {},
    with: {},
  }
  for (let seed = 1; seed <= DECISION_SEEDS; seed++) {
    const tl = simulate(scene, seed)
    for (const [role, lane] of [
      ['without', without],
      ['with', w],
    ] as const) {
      for (const [m, v] of Object.entries(tl[lane].metrics) as [MetricName, number][])
        sum[role][m] = (sum[role][m] ?? 0) + v
    }
  }
  const names =
    scene.presentation?.metrics ??
    (Object.keys(METRIC_BETTER) as MetricName[]).filter(
      (m) => (sum.with[m] ?? 0) !== 0 || (sum.without[m] ?? 0) !== 0,
    )
  return names.map((name) => {
    const a = round((sum.without[name] ?? 0) / DECISION_SEEDS)
    const b = round((sum.with[name] ?? 0) / DECISION_SEEDS)
    const better = METRIC_BETTER[name]
    const winner =
      a === b ? 'tie' : (better === 'lower' ? b < a : b > a) ? 'with' : ('without' as const)
    return {
      name,
      label: scene.presentation?.metricLabels?.[name] ?? METRIC_TEXT[name],
      better,
      without: a,
      with: b,
      winner,
    }
  })
}

export function decisionFor(concept: Concept, scene?: Scene): Decision {
  const { when, whenNot } = splitWhen(lessonSection(concept.lesson, 'when to use'))
  const watch = lessonSection(concept.lesson, 'watch for')
    .split('\n')
    .filter((l) => /^\s*[-*] /.test(l))
    .map((l) => l.replace(/^\s*[-*] /, '').trim())
  const metrics = sceneMetrics(scene)
  const keyName = concept.predict?.metric ?? metrics[0]?.name
  const labels = scene?.presentation?.laneLabels
  const roles = scene?.roles
  return {
    id: concept.id,
    title: concept.title,
    verdict: concept.takeaway,
    when,
    whenNot,
    failure: concept.check,
    watch,
    key: metrics.find((m) => m.name === keyName),
    metrics,
    lanes: roles && {
      without: labels?.[roles.without] ?? roles.without,
      with: labels?.[roles.with] ?? roles.with,
    },
    sources: concept.sources,
  }
}
