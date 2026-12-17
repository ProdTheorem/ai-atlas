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
    })
    .optional(),
  example: z.string().min(1).optional(),
  check: z.strictObject({ question: z.string().min(1), answer: z.string().min(1) }).optional(),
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
