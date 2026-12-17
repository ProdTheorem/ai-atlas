// Pure: builds the concept registry from raw file contents keyed by path.
import { parse as parseYaml } from 'yaml'
import { ConceptError, parseConcept, type ConceptMeta } from './schema.ts'

export type Concept = ConceptMeta & { lesson: string }
export type RawFiles = Record<string, string>

export const folderOf = (path: string) => path.match(/concepts\/([^/]+)\/[^/]+$/)?.[1]

/**
 * yamlFiles and lessonFiles map paths like ".../concepts/<id>/concept.yaml" to file text.
 * Every folder needs a valid concept.yaml whose id matches the folder name.
 */
export function buildRegistry(yamlFiles: RawFiles, lessonFiles: RawFiles): Map<string, Concept> {
  const lessons = new Map(Object.entries(lessonFiles).map(([p, text]) => [folderOf(p), text]))
  const registry = new Map<string, Concept>()
  for (const [path, text] of Object.entries(yamlFiles).sort()) {
    const folder = folderOf(path)
    const meta = parseConcept(parseYaml(text), path)
    if (meta.id !== folder) {
      throw new ConceptError(
        `Invalid ${path}\n  field "id": "${meta.id}" must match folder name "${folder}"`,
      )
    }
    registry.set(meta.id, { ...meta, lesson: lessons.get(folder) ?? '' })
  }
  return registry
}
