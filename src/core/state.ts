// Pure: the state at step N is a fold of the first N events, so stepping back is free (DESIGN §1).
import { metricsOf, type Metrics, type SimEvent } from './scene.ts'

export type ActorKind = 'agent' | 'task' | 'gate'
export type ActorState = { id: string; kind: ActorKind; status: string; owner?: string }
export type SceneState = {
  step: number
  t: number
  actors: ActorState[]
  /** Message arrows sent at the current step. */
  arrows: { from: string; to: string }[]
  caption: string
  metrics: Metrics
}

export const describe = (e: SimEvent) =>
  e.caption ?? [e.actor, e.kind, e.target].filter(Boolean).join(' ')

export function stateAt(events: readonly SimEvent[], step: number): SceneState {
  const n = Math.max(0, Math.min(step, events.length))
  const applied = events.slice(0, n)
  const actors = new Map<string, ActorState>()
  const put = (id: string | undefined, kind: ActorKind, status: string, owner?: string) => {
    if (!id) return
    const prev = actors.get(id)
    actors.set(id, { id, kind: prev?.kind ?? kind, status, owner: owner ?? prev?.owner })
  }
  for (const e of applied) {
    switch (e.kind) {
      case 'spawn':
        put(e.actor, 'agent', 'idle')
        break
      case 'assign':
        put(e.actor, 'agent', 'assigned')
        put(e.target, 'task', 'assigned', e.actor)
        break
      case 'work':
        put(e.actor, 'agent', 'working')
        put(e.target, 'task', 'in progress', e.actor)
        break
      case 'wait':
        put(e.actor, 'agent', 'waiting')
        break
      case 'message':
        put(e.actor, 'agent', 'messaging')
        break
      case 'gate-pass':
        put(e.actor, 'gate', 'passed')
        if (e.target && actors.has(e.target)) put(e.target, 'gate', 'passed')
        break
      case 'gate-fail':
        put(e.actor, 'gate', 'failed')
        if (e.target && actors.has(e.target)) put(e.target, 'gate', 'failed')
        break
      case 'merge':
        put(e.actor, 'agent', 'merging')
        put(e.target, 'task', 'merged', e.actor)
        break
      case 'done':
        if (e.target) {
          put(e.target, 'task', 'done')
          put(e.actor, 'agent', 'idle')
        } else put(e.actor, 'agent', 'done')
        break
    }
  }
  const last = applied.at(-1)
  return {
    step: n,
    t: last?.t ?? 0,
    actors: [...actors.values()],
    arrows:
      last?.kind === 'message' && last.actor && last.target
        ? [{ from: last.actor, to: last.target }]
        : [],
    caption: last ? describe(last) : 'Ready. Press Start or step forward.',
    metrics: metricsOf(applied),
  }
}
