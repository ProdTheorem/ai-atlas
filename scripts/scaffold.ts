// Writes a new, valid concept folder. Touches nothing outside content/concepts/<id>/.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function scaffoldConcept(
  root: string,
  id: string,
  today = new Date().toISOString().slice(0, 10),
): string[] {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id))
    throw new Error(`id "${id}" must be kebab-case, like swarm-vs-single`)
  const dir = join(root, 'content', 'concepts', id)
  if (existsSync(dir)) throw new Error(`${dir} already exists`)
  mkdirSync(dir, { recursive: true })
  const title = id.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())
  const files: Record<string, string> = {
    'concept.yaml': `id: ${id}
title: ${title}
takeaway: TODO one plain sentence a beginner can remember.
category: orchestration # foundations | specification | context | tooling | orchestration | evaluation | safety | models | operations | workflow
level: intro # intro | core | advanced
links: [] # - { to: other-concept-id, rel: builds-on }
sources: [] # - { url: "https://...", author: "...", date: ${today}, note: "..." }
lastReviewed: ${today}
`,
    'lesson.md': `# ${title}\n\nTODO: what it is, when it helps, when it fails, and what to measure.\n`,
  }
  return Object.entries(files).map(([name, text]) => {
    const path = join(dir, name)
    writeFileSync(path, text)
    return path
  })
}
