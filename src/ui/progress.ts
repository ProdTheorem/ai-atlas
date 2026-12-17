// Reader progress (issue #120): which lessons are done and which predictions were right.
// Browser-only (localStorage). The helpers are pure; the store at the bottom is the only side effect.
import { useSyncExternalStore } from 'react'

export type Progress = {
  v: 1
  /** Lesson id → ISO date the reader finished its Check step (or its last step, if it has no Check). */
  done: Record<string, string>
  /** Lesson ids where the reader's prediction matched the result at least once. */
  right: string[]
}

/** A named group of lessons: an area today, a track (issue #119) later. */
export type Group = { id: string; title: string; ids: readonly string[] }
export type GroupCount = Group & { done: number; total: number; complete: boolean }
export type Milestone = { id: string; label: string; reached: boolean }

export const emptyProgress = (): Progress => ({ v: 1, done: {}, right: [] })

/** Reads stored JSON; anything unreadable or of another shape starts fresh. */
export function parseProgress(raw: string | null | undefined): Progress {
  if (!raw) return emptyProgress()
  try {
    const p = JSON.parse(raw) as Partial<Progress>
    const done =
      p && typeof p.done === 'object' && p.done && !Array.isArray(p.done)
        ? Object.fromEntries(Object.entries(p.done).filter(([, d]) => typeof d === 'string'))
        : {}
    const right = Array.isArray(p?.right) ? p.right.filter((x) => typeof x === 'string') : []
    return { v: 1, done, right: [...new Set(right)] }
  } catch {
    return emptyProgress()
  }
}

/** Marks a lesson done; keeps the first date if it was already done. */
export const markDone = (p: Progress, id: string, at: string): Progress =>
  p.done[id] ? p : { ...p, done: { ...p.done, [id]: at } }

/** Records a prediction; only a right one is kept, and once per lesson. */
export const markPrediction = (p: Progress, id: string, right: boolean): Progress =>
  !right || p.right.includes(id) ? p : { ...p, right: [...p.right, id] }

export const isDone = (p: Progress, id: string) => id in p.done

/** Done and total per group. */
export const groupCounts = (p: Progress, groups: readonly Group[]): GroupCount[] =>
  groups.map((g) => {
    const done = g.ids.filter((id) => isDone(p, id)).length
    return { ...g, done, total: g.ids.length, complete: g.ids.length > 0 && done === g.ids.length }
  })

export const PREDICT_GOAL = 5

/** Quiet milestones: no streaks, no points. */
export function milestones(p: Progress, areas: readonly Group[]): Milestone[] {
  return [
    { id: 'first-lesson', label: 'First lesson', reached: Object.keys(p.done).length > 0 },
    {
      id: 'predicted-5',
      label: `Predicted ${PREDICT_GOAL} right`,
      reached: p.right.length >= PREDICT_GOAL,
    },
    {
      id: 'first-area',
      label: 'First area complete',
      reached: groupCounts(p, areas).some((a) => a.complete),
    },
  ]
}

/** Pretty JSON for the "Export" download. */
export const exportProgress = (p: Progress) => JSON.stringify(p, null, 2)

// ---- Store: localStorage plus a subscription for React. ----

export const PROGRESS_KEY = 'atlas.progress'
const listeners = new Set<() => void>()
let cache: { raw: string | null; value: Progress } | null = null

function readRaw(): string | null {
  try {
    return localStorage.getItem(PROGRESS_KEY)
  } catch {
    return null
  }
}

export function loadProgress(): Progress {
  const raw = readRaw()
  if (!cache || cache.raw !== raw) cache = { raw, value: parseProgress(raw) }
  return cache.value
}

function save(next: Progress) {
  if (next === loadProgress()) return
  const raw = JSON.stringify(next)
  try {
    localStorage.setItem(PROGRESS_KEY, raw)
  } catch {
    /* private mode: keep it for this visit only */
  }
  cache = { raw: readRaw(), value: next }
  listeners.forEach((l) => l())
}

export const progressStore = {
  finish: (id: string) => save(markDone(loadProgress(), id, new Date().toISOString())),
  predicted: (id: string, right: boolean) => save(markPrediction(loadProgress(), id, right)),
  reset: () => save(emptyProgress()),
  subscribe(l: () => void) {
    listeners.add(l)
    const onStorage = (e: StorageEvent) => e.key === PROGRESS_KEY && l()
    window.addEventListener('storage', onStorage) // other tabs
    return () => {
      listeners.delete(l)
      window.removeEventListener('storage', onStorage)
    }
  },
}

/** The reader's progress, re-rendering on change. */
const EMPTY = emptyProgress()
export const useProgress = () =>
  useSyncExternalStore(progressStore.subscribe, loadProgress, () => EMPTY)
