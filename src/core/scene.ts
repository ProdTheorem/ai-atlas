// Pure: no React, no drawing. A scene turns (seed, knobs) into Timelines of plain events (DESIGN §1–2).
import { createRng, type Rng } from './rng.ts'

export type EventKind =
  'spawn' | 'assign' | 'work' | 'wait' | 'message' | 'gate-pass' | 'gate-fail' | 'merge' | 'done'

export type Metrics = { ticks: number; cost: number; rework: number; defectsCaught: number }

export type SimEvent = {
  t: number
  kind: EventKind
  actor?: string
  target?: string
  caption?: string
  /** Metric deltas this event adds (ticks come from t). */
  metrics?: Partial<Omit<Metrics, 'ticks'>>
}

export type Timeline = { events: SimEvent[]; metrics: Metrics }
export type KnobSpec = { label?: string; min: number; max: number; step?: number; default: number }
export type Knobs = Record<string, number>
/** One lane of a scene, such as "with" or "without" the technique. Gets a fresh Rng from the same seed. */
export type LaneFn = (rng: Rng, knobs: Knobs) => SimEvent[]

/** Optional wording for the comparison UI. Lane order: the first lane is "without", the second "with". */
export type Presentation = Readonly<{
  laneLabels: Readonly<Record<string, string>>
  /** One button per failure case: sets a knob to a value. */
  failures: readonly { label: string; knob: string; value: number }[]
  metrics?: readonly (keyof Metrics)[]
  verdict: (tl: Readonly<Record<string, Timeline>>) => string
}>

export type Scene = Readonly<{
  presentation?: Presentation
  knobs: Readonly<Record<string, KnobSpec>>
  lanes: Readonly<Record<string, LaneFn>>
  /** Shown as the "toy model" assumptions (FR-4.2). */
  assumptions: readonly string[]
}>

export function defineScene(def: Scene): Scene {
  const knobNames = Object.keys(def.knobs)
  if (knobNames.length > 3)
    throw new Error(`A scene has at most 3 knobs (FR-2.5), got ${knobNames.length}`)
  if (Object.keys(def.lanes).length === 0) throw new Error('A scene needs at least one lane')
  for (const [name, k] of Object.entries(def.knobs)) {
    if (!(k.min <= k.default && k.default <= k.max))
      throw new Error(`knob "${name}": default must be within min..max`)
  }
  return Object.freeze(def)
}

/** Fills missing knobs with defaults and clamps the rest into range. */
export function resolveKnobs(scene: Scene, knobs: Knobs = {}): Knobs {
  return Object.fromEntries(
    Object.entries(scene.knobs).map(([name, k]) => {
      const v = knobs[name]
      return [
        name,
        typeof v === 'number' && Number.isFinite(v)
          ? Math.min(k.max, Math.max(k.min, v))
          : k.default,
      ]
    }),
  )
}

/** Metrics are a fold of the events, so what is measured is exactly what is drawn. */
export function metricsOf(events: readonly SimEvent[]): Metrics {
  const m: Metrics = { ticks: 0, cost: 0, rework: 0, defectsCaught: 0 }
  for (const e of events) {
    m.ticks = Math.max(m.ticks, e.t)
    m.cost += e.metrics?.cost ?? 0
    m.rework += e.metrics?.rework ?? 0
    m.defectsCaught += e.metrics?.defectsCaught ?? 0
  }
  return m
}

/** Pure and deterministic: same scene, seed and knobs give identical timelines (AC-5). */
export function simulate(scene: Scene, seed: number, knobs: Knobs = {}): Record<string, Timeline> {
  const k = resolveKnobs(scene, knobs)
  return Object.fromEntries(
    Object.entries(scene.lanes).map(([lane, run]) => {
      const events = [...run(createRng(seed), k)].sort((a, b) => a.t - b.t) // stable sort keeps same-tick order
      return [lane, { events, metrics: metricsOf(events) }]
    }),
  )
}
