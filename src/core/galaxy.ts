// Pure: lays the learning areas out as galaxies and places each concept inside its area (semantic zoom, FR-5).
import type { Graph } from './graph.ts'
import type { Concept } from './registry.ts'
import { CATEGORIES, type Category } from './schema.ts'

export type Area = {
  id: Category
  x: number
  y: number
  r: number
  ids: string[]
  explored: boolean
}
export type Galaxy = {
  width: number
  height: number
  areas: Area[]
  pos: Map<string, { x: number; y: number }>
  bridges: { from: Category; to: Category; count: number }[]
}

const LEVEL_ORDER = { intro: 0, core: 1, advanced: 2 } as const

/** Every category in the schema becomes an area, in a staggered grid; areas without concepts are "unexplored". */
export function buildGalaxy(
  concepts: ReadonlyMap<string, Concept>,
  graph: Graph,
  categories: readonly Category[] = CATEGORIES,
): Galaxy {
  const cols = Math.ceil(categories.length / 2),
    cell = 200,
    width = cols * cell + cell / 4,
    height = 520
  const pos = new Map<string, { x: number; y: number }>()
  const areas = categories.map((id, i) => {
    const row = i < cols ? 0 : 1,
      col = row ? i - cols : i
    const x = cell / 2 + col * cell + (row ? cell / 4 : 0),
      y = row ? 370 : 150
    const members = [...concepts.values()]
      .filter((c) => c.category === id)
      .sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || a.id.localeCompare(b.id))
    const ring = members.length > 1 ? 34 + 6 * members.length : 0
    members.forEach((c, k) => {
      const a = -Math.PI / 2 + (2 * Math.PI * k) / members.length
      pos.set(c.id, { x: x + ring * Math.cos(a), y: y + ring * 0.7 * Math.sin(a) })
    })
    return {
      id,
      x,
      y,
      r: Math.min(90, 58 + ring * 0.5),
      ids: members.map((c) => c.id),
      explored: members.length > 0,
    }
  })
  const counts = new Map<string, number>()
  for (const e of graph.edges) {
    const a = concepts.get(e.from)!.category,
      b = concepts.get(e.to)!.category
    if (a === b) continue
    const key = [a, b].sort().join('|')
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const bridges = [...counts].map(([k, count]) => {
    const [from, to] = k.split('|') as [Category, Category]
    return { from, to, count }
  })
  return { width, height, areas, pos, bridges }
}
