// Colour and label per learning area. Values are CSS variables (themes.css), so each theme sets its own palette. Keyed by the schema's category enum, so TypeScript flags a missing colour.
import type { Category } from '../core/schema.ts'

export const AREA_COLOURS: Record<Category, string> = {
  foundations: 'var(--area-foundations)',
  specification: 'var(--area-specification)',
  context: 'var(--area-context)',
  tooling: 'var(--area-tooling)',
  orchestration: 'var(--area-orchestration)',
  evaluation: 'var(--area-evaluation)',
  safety: 'var(--area-safety)',
  models: 'var(--area-models)',
  operations: 'var(--area-operations)',
  workflow: 'var(--area-workflow)',
}

export const areaLabel = (c: Category) => c[0].toUpperCase() + c.slice(1)
