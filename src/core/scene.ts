// Pure: no React, no drawing. A scene turns (seed, knobs) into Timelines of plain events (DESIGN §1–2).
import { createRng, type Rng } from './rng.ts'

export type EventKind =
  'spawn' | 'assign' | 'work' | 'wait' | 'message' | 'gate-pass' | 'gate-fail' | 'merge' | 'done'

/**
 * latency (ms on the critical path) and quality (points, e.g. correct answers) are optional:
 * a lane has them only if one of its events adds to them, so older scenes are unchanged.
 */
export type Metrics = {
  ticks: number
  cost: number
  rework: number
  defectsCaught: number
  latency?: number
  quality?: number
}
export type MetricName = keyof Metrics
/** Every metric with its better direction. Single source for validation, claims and the UI. */
export const METRIC_BETTER = {
  ticks: 'lower',
  cost: 'lower',
  rework: 'lower',
  defectsCaught: 'higher',
  latency: 'lower',
  quality: 'higher',
} as const satisfies Record<MetricName, 'lower' | 'higher'>
export const METRIC_NAMES = Object.keys(METRIC_BETTER) as [MetricName, ...MetricName[]]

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

/** Optional wording for the comparison UI. Lane order comes from Scene.roles, not key order. */
export type Presentation = Readonly<{
  laneLabels: Readonly<Record<string, string>>
  /** One button per failure case: sets a knob to a value. */
  failures: readonly { label: string; knob: string; value: number }[]
  metrics?: readonly MetricName[]
  /** Per-scene names for a metric when the generic one misleads, e.g. rework -> "Duplicate PRs". */
  metricLabels?: Readonly<Partial<Record<MetricName, string>>>
  verdict: (tl: Readonly<Record<string, Timeline>>) => string
}>

/** Which lane runs without the technique and which with it. Required for two or more lanes. */
export type Role = 'without' | 'with'
export type Roles = Readonly<Record<Role, string>>
/** A named count over one lane's timeline, e.g. "leaks". Defined next to the captions it counts. */
export type Measure = (tl: Timeline) => number

/**
 * A checkable statement about the scene, e.g. "with has less rework than without at knobs K,
 * summed over seeds 1-10". Checked for every concept by one generic test (src/core/claims.ts).
 */
export type Claim = Readonly<{
  says: string
  knobs?: Knobs
  /** A Metrics key or a name in Scene.measures. */
  measure: string
  lane: Role
  is: 'less' | 'more' | 'equal'
  /** Another lane at the same knobs, a lane at other knobs, or a fixed number. */
  than: Role | number | Readonly<{ lane: Role; knobs?: Knobs }>
  /** Margin: "more" means got > than + by, "less" means got + by < than. Default 0. */
  by?: number
  /** Check every seed on its own instead of the sum. */
  eachSeed?: boolean
  /** Seeds 1..seeds. Default 10. */
  seeds?: number
}>

export type Scene = Readonly<{
  roles?: Roles
  measures?: Readonly<Record<string, Measure>>
  claims?: readonly Claim[]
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
  const laneNames = Object.keys(def.lanes)
  if (laneNames.length === 0) throw new Error('A scene needs at least one lane')
  if (def.roles) {
    const { without, with: w } = def.roles
    if (without === w || !laneNames.includes(without) || !laneNames.includes(w))
      throw new Error(`roles must name two different lanes of ${laneNames.join(', ')}`)
  } else if (laneNames.length > 1 || def.claims?.length) {
    throw new Error('A scene with two lanes or with claims needs roles: { without, with }')
  }
  for (const c of def.claims ?? []) {
    if (!(METRIC_NAMES as string[]).includes(c.measure) && !def.measures?.[c.measure])
      throw new Error(`claim "${c.says}": unknown measure "${c.measure}"`)
  }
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
    for (const opt of ['latency', 'quality'] as const) {
      const d = e.metrics?.[opt]
      if (d !== undefined) m[opt] = (m[opt] ?? 0) + d
    }
  }
  return m
}

/** Lane names in display order: "without" first, then "with", then any others in key order. */
export function laneOrder(scene: Scene): string[] {
  const first = scene.roles ? [scene.roles.without, scene.roles.with] : []
  return [...first, ...Object.keys(scene.lanes).filter((n) => !first.includes(n))]
}

/** Pure and deterministic: same scene, seed and knobs give identical timelines (AC-5). */
export function simulate(scene: Scene, seed: number, knobs: Knobs = {}): Record<string, Timeline> {
  const k = resolveKnobs(scene, knobs)
  return Object.fromEntries(
    laneOrder(scene).map((lane) => {
      const run = scene.lanes[lane]
      const events = [...run(createRng(seed), k)].sort((a, b) => a.t - b.t) // stable sort keeps same-tick order
      return [lane, { events, metrics: metricsOf(events) }]
    }),
  )
}
