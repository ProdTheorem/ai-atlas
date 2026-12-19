// Pure: no React, no Node APIs. Validates concept.yaml (FR-1.2).
import { z } from 'zod'
import { METRIC_NAMES } from './scene.ts'

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a date like 2026-12-15')
export const conceptId = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'must be kebab-case, like swarm-vs-single')

/** The learning areas of docs/ATLAS_MAP.md, in map order. Single source for the graph, legend and colours. */
export const categoryEnum = z.enum([
  'foundations',
  'specification',
  'context',
  'tooling',
  'orchestration',
  'evaluation',
  'safety',
  'models',
  'operations',
  'workflow',
])
export const CATEGORIES = categoryEnum.options
export type Category = z.infer<typeof categoryEnum>

export const TIERS = ['small', 'mid', 'frontier'] as const
export type Tier = (typeof TIERS)[number]

/** A prediction answer written as a plain outcome sentence, mapped to the lane (or tie) it means. */
export const choiceSchema = z.strictObject({
  text: z.string().min(1),
  lane: z.enum(['without', 'with', 'tie']),
})

export const conceptSchema = z.strictObject({
  id: conceptId,
  title: z.string().min(1),
  takeaway: z.string().min(1),
  category: categoryEnum,
  level: z.enum(['intro', 'core', 'advanced']),
  links: z.array(z.strictObject({ to: conceptId, rel: z.string().min(1) })),
  sources: z.array(
    z.strictObject({
      url: z.url(),
      author: z.string().min(1),
      date: isoDate,
      note: z.string().optional(),
    }),
  ),
  lastReviewed: isoDate,
  // Learning flow v2. All optional: the page falls back to a generic prompt or hides the section.
  predict: z
    .strictObject({
      prompt: z.string().min(1),
      metric: z.enum(METRIC_NAMES).optional(),
      /** Outcome sentences, one per lane (tie optional). Absent: the page offers the lane names. */
      choices: z
        .array(choiceSchema)
        .min(2)
        .max(3)
        .refine(
          (c) =>
            new Set(c.map((x) => x.lane)).size === c.length &&
            ['without', 'with'].every((l) => c.some((x) => x.lane === l)),
          'needs one choice for each of "without" and "with", and at most one "tie"',
        )
        .optional(),
    })
    .optional(),
  /** One sentence on why this matters, shown on the Hook step. */
  hook: z.string().min(1).optional(),
  /** What to look for in the lanes, shown above them on the Watch step. */
  watchHint: z.string().min(1).optional(),
  example: z.string().min(1).optional(),
  check: z
    .strictObject({
      question: z.string().min(1),
      answer: z.string().min(1),
      // Own wrong choices, each with a one-line why. Used instead of other lessons' answers when present.
      wrong: z
        .array(z.strictObject({ text: z.string().min(1), why: z.string().min(1) }))
        .min(1)
        .max(3)
        .optional(),
    })
    .optional(),
  /** Optional hint: which model tiers this technique matters most for. */
  models: z
    .strictObject({ tiers: z.array(z.enum(TIERS)).min(1), why: z.string().min(1) })
    .optional(),
})

export type ConceptMeta = z.infer<typeof conceptSchema>

export class ConceptError extends Error {}

/** content/paths/<name>.yaml: an ordered list of concept ids. */
export const pathSchema = z.strictObject({
  title: z.string().min(1),
  ids: z.array(conceptId).min(1),
})
export type LearningPathMeta = z.infer<typeof pathSchema>

/** Validates a parsed learning-path YAML. Throws a ConceptError that names the file and every bad field. */
export function parsePath(data: unknown, file: string): LearningPathMeta {
  return parseWith(pathSchema, data, file)
}

/** Validates parsed YAML. Throws a ConceptError that names the file and every bad field. */
export function parseConcept(data: unknown, file: string): ConceptMeta {
  return parseWith(conceptSchema, data, file)
}

function parseWith<T>(schema: z.ZodType<T>, data: unknown, file: string): T {
  const result = schema.safeParse(data)
  if (result.success) return result.data
  const lines = result.error.issues.map(
    (i) => `  field "${i.path.join('.') || '(root)'}": ${i.message}`,
  )
  throw new ConceptError(`Invalid ${file}\n${lines.join('\n')}`)
}

/** content/practitioners/<id>/practitioner.yaml: a person or repo and the AI practices it uses (issue #83). */
export const practitionerSchema = z.strictObject({
  id: conceptId,
  kind: z.enum(['person', 'repo']),
  name: z.string().min(1),
  handle: z.string().min(1),
  avenue: z.string().min(1),
  blurb: z.string().min(1),
  practices: z
    .array(
      z.strictObject({
        name: z.string().min(1),
        why: z.string().min(1),
        concepts: z.array(conceptId).min(1),
        source: z.strictObject({
          url: z.url(),
          date: isoDate,
          note: z.string().optional(),
        }),
      }),
    )
    .min(1),
  path: z.array(conceptId).min(1),
  lastReviewed: isoDate,
})
export type Practitioner = z.infer<typeof practitionerSchema>

/** Validates a parsed practitioner YAML. Throws a ConceptError that names the file and every bad field. */
export function parsePractitioner(data: unknown, file: string): Practitioner {
  return parseWith(practitionerSchema, data, file)
}

/** content/goals/<id>/goal.yaml: start from what you want to do (issue #84). */
export const goalSchema = z.strictObject({
  id: conceptId,
  title: z.string().min(1),
  order: z.number().int(),
  aim: z.string().min(1),
  path: z.strictObject({
    novice: z.array(conceptId).min(1),
    practitioner: z.array(conceptId),
    expert: z.array(conceptId),
  }),
  practitioners: z.array(conceptId),
})
export type Goal = z.infer<typeof goalSchema>

/** Validates a parsed goal YAML. Throws a ConceptError that names the file and every bad field. */
export function parseGoal(data: unknown, file: string): Goal {
  return parseWith(goalSchema, data, file)
}

const stageIds = z.array(conceptId).default([])

/** content/tracks/<id>/track.yaml: a role-based specialization built from goals (issue #119). */
export const trackSchema = z.strictObject({
  id: conceptId,
  title: z.string().min(1),
  order: z.number().int(),
  /** Who the track is for, one sentence. */
  role: z.string().min(1),
  /** What you'll be able to do after the track. */
  outcomes: z.array(z.string().min(1)).min(2).max(4),
  /** Ordered sections: an existing goal, or extra lessons the goals don't cover. */
  sections: z
    .array(
      z.union([
        z.strictObject({ goal: conceptId }),
        z.strictObject({
          title: z.string().min(1),
          novice: stageIds,
          practitioner: stageIds,
          expert: stageIds,
        }),
      ]),
    )
    .min(1),
})
export type Track = z.infer<typeof trackSchema>

/** Validates a parsed track YAML. Throws a ConceptError that names the file and every bad field. */
export function parseTrack(data: unknown, file: string): Track {
  return parseWith(trackSchema, data, file)
}
