// Pure: builds the "Start from a goal" list (issue #84) from content/goals/<id>/goal.yaml.
import { parse as parseYaml } from 'yaml'
import type { LearningPath } from './graph.ts'
import { ConceptError, parseGoal, type Goal } from './schema.ts'

export type { Goal }

export const STAGES = ['novice', 'practitioner', 'expert'] as const
export type Stage = (typeof STAGES)[number]

const folderOf = (path: string) => path.match(/goals\/([^/]+)\/[^/]+$/)?.[1]

/** The goal's path as three learning paths, novice → practitioner → expert; empty stages are dropped. */
export const goalStages = (g: Goal): (LearningPath & { stage: Stage })[] =>
  STAGES.map((stage) => ({
    stage,
    title: stage[0].toUpperCase() + stage.slice(1),
    ids: g.path[stage],
  })).filter((s) => s.ids.length)

/** Every concept id on the goal's path, in order. */
export const goalConcepts = (g: Goal) => STAGES.flatMap((s) => g.path[s])

/** Unknown concept and practitioner ids, and concepts listed twice. */
export function goalProblems(
  g: Goal,
  concepts: ReadonlyMap<string, unknown>,
  people: ReadonlySet<string>,
): string[] {
  const ids = goalConcepts(g)
  return [
    ...ids.filter((id) => !concepts.has(id)).map((id) => `unknown concept id: ${id}`),
    ...g.practitioners
      .filter((id) => !people.has(id))
      .map((id) => `unknown practitioner id: ${id}`),
    ...ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `concept listed twice: ${id}`),
  ]
}

/**
 * yamlFiles maps ".../goals/<id>/goal.yaml" to file text. The id must match the folder and, when
 * `concepts` and `people` are given, every id must exist. Sorted by `order`.
 */
export function buildGoals(
  yamlFiles: Record<string, string>,
  concepts?: ReadonlyMap<string, unknown>,
  people?: ReadonlySet<string>,
): Goal[] {
  return Object.entries(yamlFiles)
    .map(([path, text]) => {
      const g = parseGoal(parseYaml(text), path)
      const folder = folderOf(path)
      if (g.id !== folder)
        throw new ConceptError(
          `Invalid ${path}\n  field "id": "${g.id}" must match folder "${folder}"`,
        )
      const bad = concepts && people ? goalProblems(g, concepts, people) : []
      if (bad.length) throw new ConceptError(`Invalid ${path}\n  ${bad.join('\n  ')}`)
      return g
    })
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
}
