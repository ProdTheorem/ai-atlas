// Pure: the inline glossary (issue #163), from content/glossary/glossary.yaml.
import { parse as parseYaml } from 'yaml'
import { z } from 'zod'

const entrySchema = z.strictObject({
  term: z.string().min(1),
  aliases: z.array(z.string().min(1)).default([]),
  /** One line, plain words. */
  definition: z.string().min(1).max(140),
})
export type GlossaryEntry = z.infer<typeof entrySchema>

/** Parses the glossary YAML; throws on a bad entry or a term/alias listed twice. */
export function buildGlossary(text: string, file = 'glossary.yaml'): GlossaryEntry[] {
  const r = z.array(entrySchema).safeParse(parseYaml(text))
  if (!r.success)
    throw new Error(
      `Invalid ${file}\n  ${r.error.issues.map((i) => i.path.join('.') + ': ' + i.message).join('\n  ')}`,
    )
  const names = r.data.flatMap((e) => [e.term, ...e.aliases].map((n) => n.toLowerCase()))
  const dup = names.find((n, i) => names.indexOf(n) !== i)
  if (dup) throw new Error(`Invalid ${file}\n  "${dup}" is listed twice`)
  return r.data
}

export type Segment = { text: string; entry?: GlossaryEntry }

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Splits text into plain and glossary segments. Matches whole words, ignores case, and marks only
 * the first use of each term so a paragraph is not covered in underlines.
 */
export function splitTerms(text: string, glossary: readonly GlossaryEntry[]): Segment[] {
  const byName = new Map(
    glossary.flatMap((e) => [e.term, ...e.aliases].map((n) => [n.toLowerCase(), e] as const)),
  )
  if (!byName.size) return [{ text }]
  const names = [...byName.keys()].sort((a, b) => b.length - a.length).map(escape)
  const re = new RegExp(`(?<![\\w@])(${names.join('|')})(?![\\w@])`, 'gi')
  const seen = new Set<GlossaryEntry>()
  const out: Segment[] = []
  let last = 0
  for (const m of text.matchAll(re)) {
    const entry = byName.get(m[0].toLowerCase())!
    if (seen.has(entry)) continue
    seen.add(entry)
    if (m.index! > last) out.push({ text: text.slice(last, m.index) })
    out.push({ text: m[0], entry })
    last = m.index! + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last) })
  return out
}
