// Pure: builds the practitioner list (people and repos, issue #83) and lays them out on a ring around the map.
import { parse as parseYaml } from 'yaml'
import type { LearningPath } from './graph.ts'
import { ConceptError, parsePractitioner, type Practitioner } from './schema.ts'

export type { Practitioner }

const folderOf = (path: string) => path.match(/practitioners\/([^/]+)\/[^/]+$/)?.[1]

/** Every concept id a practitioner's practices use, in first-use order, without repeats. */
export const conceptsOf = (p: Practitioner) => [...new Set(p.practices.flatMap((x) => x.concepts))]

/** Unknown concept ids in a practitioner's practices and path. */
export const unknownPractitionerIds = (p: Practitioner, concepts: ReadonlyMap<string, unknown>) =>
  [...new Set([...conceptsOf(p), ...p.path])].filter((id) => !concepts.has(id))

/** "Learn like X": the practitioner's path as a learning path. */
export const learnLike = (p: Practitioner): LearningPath => ({
  title: `Learn like ${p.name}`,
  ids: p.path,
})

/** Who uses a concept, in list order. */
export const usersOf = (list: readonly Practitioner[], conceptId: string) =>
  list.filter((p) => conceptsOf(p).includes(conceptId))

/**
 * yamlFiles maps ".../practitioners/<id>/practitioner.yaml" to file text. The id must match the folder,
 * and, when `concepts` is given, every concept id must exist in it.
 */
export function buildPractitioners(
  yamlFiles: Record<string, string>,
  concepts?: ReadonlyMap<string, unknown>,
): Practitioner[] {
  return Object.entries(yamlFiles)
    .sort()
    .map(([path, text]) => {
      const p = parsePractitioner(parseYaml(text), path)
      const folder = folderOf(path)
      if (p.id !== folder)
        throw new ConceptError(
          `Invalid ${path}\n  field "id": "${p.id}" must match folder "${folder}"`,
        )
      const bad = concepts ? unknownPractitionerIds(p, concepts) : []
      if (bad.length)
        throw new ConceptError(`Invalid ${path}\n  unknown concept ids: ${bad.join(', ')}`)
      return p
    })
}

export type RingSlot = { id: string; x: number; y: number; angle: number }

/**
 * Places practitioners evenly on an ellipse around the map (centre cx, cy; radii rx, ry), starting at the top
 * and going clockwise. Deterministic: same ids in, same positions out.
 */
export function buildPeopleRing(
  ids: readonly string[],
  ring: { cx: number; cy: number; rx: number; ry: number },
): RingSlot[] {
  return ids.map((id, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, ids.length)
    return {
      id,
      angle,
      x: ring.cx + ring.rx * Math.cos(angle),
      y: ring.cy + ring.ry * Math.sin(angle),
    }
  })
}
