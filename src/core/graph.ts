// Pure: builds the concept graph from links[] and lays it out with a small seeded force simulation (FR-5).
import { createRng } from './rng.ts'
import type { Concept } from './registry.ts'

export type GNode = {
  id: string
  title: string
  category: Concept['category']
  level: Concept['level']
  x: number
  y: number
}
export type GEdge = { from: string; to: string; rel: string }
export type Graph = { nodes: GNode[]; edges: GEdge[] }

/** Undirected, deduplicated; links to unknown concepts are dropped (they render as "coming soon" elsewhere). */
export function buildGraph(
  concepts: ReadonlyMap<string, Concept>,
  width = 680,
  height = 360,
  seed = 7,
): Graph {
  const list = [...concepts.values()]
  const seen = new Set<string>()
  const edges: GEdge[] = []
  for (const c of list) {
    for (const l of c.links) {
      const key = [c.id, l.to].sort().join('|')
      if (!concepts.has(l.to) || l.to === c.id || seen.has(key)) continue
      seen.add(key)
      edges.push({ from: c.id, to: l.to, rel: l.rel })
    }
  }
  const rng = createRng(seed)
  const pos = list.map(() => ({
    x: (rng.next() - 0.5) * width * 0.6,
    y: (rng.next() - 0.5) * height * 0.6,
  }))
  const index = new Map(list.map((c, i) => [c.id, i]))
  const rest = Math.min(width, height) / 3.2
  for (let step = 0; step < 300; step++) {
    const f = list.map(() => ({ x: 0, y: 0 }))
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const dx = pos[i].x - pos[j].x,
          dy = pos[i].y - pos[j].y
        const d = Math.max(Math.hypot(dx, dy), 1)
        const push = (rest * rest) / d / d
        f[i].x += dx * push
        f[i].y += dy * push
        f[j].x -= dx * push
        f[j].y -= dy * push
      }
    }
    for (const e of edges) {
      const a = index.get(e.from)!,
        b = index.get(e.to)!
      const dx = pos[b].x - pos[a].x,
        dy = pos[b].y - pos[a].y
      const d = Math.max(Math.hypot(dx, dy), 1)
      const pull = ((d - rest) / d) * 0.5
      f[a].x += dx * pull
      f[a].y += dy * pull
      f[b].x -= dx * pull
      f[b].y -= dy * pull
    }
    pos.forEach((p, i) => {
      p.x += (f[i].x - p.x * 0.05) * 0.1
      p.y += (f[i].y - p.y * 0.05) * 0.1
    })
  }
  // Fit into the box with a margin, keeping the aspect ratio of the layout.
  const xs = pos.map((p) => p.x),
    ys = pos.map((p) => p.y)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const m = 70,
    sx = (width - 2 * m) / Math.max(x1 - x0, 1),
    sy = (height - 2 * m) / Math.max(y1 - y0, 1)
  const s = Math.min(sx, sy, 3)
  const nodes = list.map((c, i) => ({
    id: c.id,
    title: c.title,
    category: c.category,
    level: c.level,
    x: width / 2 + (pos[i].x - (x0 + x1) / 2) * s,
    y: height / 2 + (pos[i].y - (y0 + y1) / 2) * s,
  }))
  return { nodes, edges }
}

export const neighbours = (g: Graph, id: string) =>
  new Set(g.edges.flatMap((e) => (e.from === id ? [e.to] : e.to === id ? [e.from] : [])))

/** A learning path is an ordered list of concept ids; unknown ids are reported, not hidden. */
export type LearningPath = { title: string; ids: string[] }
export const unknownPathIds = (p: LearningPath, concepts: ReadonlyMap<string, unknown>) =>
  p.ids.filter((i) => !concepts.has(i))
