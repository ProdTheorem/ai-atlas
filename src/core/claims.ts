// Pure: checks a scene's declared claims. One generic test runs every concept's claims.
import {
  simulate,
  type Claim,
  type MetricName,
  type Knobs,
  type Role,
  type Scene,
  type Timeline,
} from './scene.ts'

export type ClaimResult = { ok: boolean; got: number; vs: number; seed?: number }

const measure = (scene: Scene, name: string, tl: Timeline) =>
  scene.measures?.[name]?.(tl) ?? tl.metrics[name as MetricName] ?? 0 // an absent optional metric counts as 0

function value(scene: Scene, c: Claim, role: Role, knobs: Knobs | undefined, seed: number) {
  return measure(scene, c.measure, simulate(scene, seed, knobs)[scene.roles![role]])
}

const holds = (c: Claim, got: number, vs: number) => {
  const by = c.by ?? 0
  return c.is === 'less' ? got + by < vs : c.is === 'more' ? got > vs + by : got === vs
}

/** Evaluates one claim. Lanes are found through scene.roles, so lane key order never matters. */
export function checkClaim(scene: Scene, c: Claim): ClaimResult {
  const seeds = Array.from({ length: c.seeds ?? 10 }, (_, i) => i + 1)
  const one = (seed: number) => {
    const got = value(scene, c, c.lane, c.knobs, seed)
    const t = c.than
    const vs =
      typeof t === 'number'
        ? t
        : typeof t === 'string'
          ? value(scene, c, t, c.knobs, seed)
          : value(scene, c, t.lane, t.knobs ?? c.knobs, seed)
    return { got, vs }
  }
  if (c.eachSeed) {
    for (const seed of seeds) {
      const r = one(seed)
      if (!holds(c, r.got, r.vs)) return { ok: false, ...r, seed }
    }
    return { ok: true, got: 0, vs: 0 }
  }
  let got = 0,
    vs = 0
  for (const seed of seeds) {
    const r = one(seed)
    got += r.got
    // A fixed number compares against the sum, not a per-seed total.
    vs = typeof c.than === 'number' ? r.vs : vs + r.vs
  }
  return { ok: holds(c, got, vs), got, vs }
}
