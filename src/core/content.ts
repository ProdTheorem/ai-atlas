// Auto-discovers content/concepts/<id>/ at build time (FR-1.4). No registry edits needed.
import { buildRegistry, folderOf } from './registry.ts'
import { parsePath } from './schema.ts'
import { buildPractitioners } from './practitioners.ts'
import { buildGoals } from './goals.ts'
import { buildTracks } from './tracks.ts'
import { buildGlossary } from './glossary.ts'
import { parse as parseYaml } from 'yaml'
import type { LearningPath } from './graph.ts'
import type { Scene } from './scene.ts'

const yamlFiles = import.meta.glob<string>('/content/concepts/*/concept.yaml', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const lessonFiles = import.meta.glob<string>('/content/concepts/*/lesson.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})

export const concepts = buildRegistry(yamlFiles, lessonFiles)

// Optional content/concepts/<id>/scene.ts, keyed by concept id.
const sceneFiles = import.meta.glob<Scene>('/content/concepts/*/scene.ts', {
  import: 'default',
  eager: true,
})
export const scenes = new Map(
  Object.entries(sceneFiles).map(([path, scene]) => [folderOf(path)!, scene]),
)

const pathFiles = import.meta.glob<string>('/content/paths/*.yaml', {
  query: '?raw',
  import: 'default',
  eager: true,
})
export const paths: LearningPath[] = Object.entries(pathFiles)
  .sort()
  .map(([file, text]) => parsePath(parseYaml(text), file))

// content/practitioners/<id>/practitioner.yaml, validated against the concept registry (issue #83).
const practitionerFiles = import.meta.glob<string>('/content/practitioners/*/practitioner.yaml', {
  query: '?raw',
  import: 'default',
  eager: true,
})
export const practitioners = buildPractitioners(practitionerFiles, concepts)

// content/goals/<id>/goal.yaml: "Start from a goal" (issue #84), checked against concepts and practitioners.
const goalFiles = import.meta.glob<string>('/content/goals/*/goal.yaml', {
  query: '?raw',
  import: 'default',
  eager: true,
})
export const goals = buildGoals(goalFiles, concepts, new Set(practitioners.map((p) => p.id)))

// content/tracks/<id>/track.yaml: role-based Tracks (issue #119), built from goals plus extra lessons.
const trackFiles = import.meta.glob<string>('/content/tracks/*/track.yaml', {
  query: '?raw',
  import: 'default',
  eager: true,
})
export const tracks = buildTracks(trackFiles, goals, concepts)

// content/glossary/glossary.yaml: plain one-line definitions for the inline glossary (issue #163).
const glossaryFiles = import.meta.glob<string>('/content/glossary/glossary.yaml', {
  query: '?raw',
  import: 'default',
  eager: true,
})
export const glossary = Object.entries(glossaryFiles).flatMap(([file, text]) =>
  buildGlossary(text, file),
)
