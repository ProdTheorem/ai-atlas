// Concept search (#157): every word must match somewhere; title matches rank above body matches.
import type { Concept } from '../core/registry.ts'

// Words people type for "make it cheaper" and the like, mapped to words lessons actually use.
const SYNONYMS: Record<string, string[]> = {
  reduce: ['cut', 'lower', 'cheaper', 'save', 'saving', 'discount'],
  cheap: ['cut', 'lower', 'cheaper', 'discount', 'save'],
  faster: ['latency', 'speed', 'quick'],
  speed: ['latency', 'faster'],
}

const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, '')

/** The "When to use" section of the lesson, if it has one. */
function whenToUse(lesson: string) {
  const m = lesson.match(/^# When to use[^\n]*\n([\s\S]*?)(?=^# |$(?![\s\S]))/m)
  return m ? m[1] : ''
}

function hasWord(text: string, word: string) {
  const s = stem(word)
  return s.length > 1 && text.includes(s)
}

/** Score a concept for a query: 0 = no match, higher = better; title matches outrank body matches. */
export function scoreConcept(c: Concept, query: string): number {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return 0
  const title = c.title.toLowerCase()
  const lead = [c.hook ?? '', c.takeaway].join(' ').toLowerCase()
  const when = whenToUse(c.lesson).toLowerCase()
  const phrase = words.join(' ')
  let score = 0
  if (title === phrase) score += 1000
  else if (title.startsWith(phrase)) score += 500
  else if (title.includes(phrase)) score += 300
  let all = true
  for (const w of words) {
    if (hasWord(title, w)) score += 100
    else if (hasWord(lead, w)) score += 20
    else if (hasWord(when, w)) score += 8
    else if ((SYNONYMS[w] ?? []).some((x) => hasWord(lead, x))) score += 12
    else if ((SYNONYMS[w] ?? []).some((x) => hasWord(when, x))) score += 5
    else all = false
  }
  return all || score >= 300 ? score : 0
}

export function searchConcepts(concepts: Iterable<Concept>, query: string, limit = 8) {
  return [...concepts]
    .map((c) => ({ c, s: scoreConcept(c, query) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.c.title.localeCompare(b.c.title))
    .slice(0, limit)
    .map((x) => x.c)
}
