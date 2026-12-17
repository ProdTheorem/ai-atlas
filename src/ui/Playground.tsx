// /playground (FR-8.1): any scene, any seed and knobs, playback controls, live caption, raw event log.
import { useEffect, useMemo, useState } from 'react'
import { resolveKnobs, simulate, type Knobs, type Scene } from '../core/scene.ts'
import { stateAt } from '../core/state.ts'
import { prefersReducedMotion } from './motion.ts'
import { renderers } from './renderers/index.ts'

const SPEEDS = [0.5, 1, 2, 4]
const BASE_MS = 700
const VIEWPORT = { width: 640, height: 220 }

export function Playground({ scenes }: { scenes: Map<string, Scene> }) {
  const ids = [...scenes.keys()]
  const [sceneId, setSceneId] = useState(ids[0] ?? '')
  const scene = scenes.get(sceneId)
  const [seed, setSeed] = useState(1)
  const [knobs, setKnobs] = useState<Knobs>({})
  const [lane, setLane] = useState('')
  const [rendererId, setRendererId] = useState(renderers[0].id)
  const [step, setStep] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [playing, setPlaying] = useState(false) // nothing plays until the reader presses Play

  const timelines = useMemo(() => (scene ? simulate(scene, seed, knobs) : {}), [scene, seed, knobs])
  const laneName = lane in timelines ? lane : Object.keys(timelines)[0]
  const events = timelines[laneName]?.events ?? []
  const state = stateAt(events, step)
  const renderer = renderers.find((r) => r.id === rendererId) ?? renderers[0]

  useEffect(() => setStep(0), [scene, seed, knobs, laneName]) // any change re-runs from the start (FR-2.5)
  useEffect(() => {
    if (!playing) return
    if (step >= events.length) {
      setPlaying(false)
      return
    }
    const id = setTimeout(() => setStep((s) => s + 1), BASE_MS / speed)
    return () => clearTimeout(id)
  }, [playing, step, speed, events.length])

  if (!scene)
    return (
      <main>
        <h1>Playground</h1>
        <p>No concept has a scene.ts yet.</p>
      </main>
    )
  const k = resolveKnobs(scene, knobs)
  const go = (s: number) => {
    setPlaying(false)
    setStep(Math.max(0, Math.min(events.length, s)))
  }

  return (
    <main>
      <h1>Playground</h1>
      <fieldset>
        <legend>Scene</legend>
        <label>
          Scene{' '}
          <select
            value={sceneId}
            onChange={(e) => {
              setSceneId(e.target.value)
              setKnobs({})
            }}
          >
            {ids.map((id) => (
              <option key={id}>{id}</option>
            ))}
          </select>
        </label>{' '}
        <label>
          Lane{' '}
          <select value={laneName} onChange={(e) => setLane(e.target.value)}>
            {Object.keys(timelines).map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>{' '}
        <label>
          Seed{' '}
          <input
            type="number"
            value={seed}
            onChange={(e) => setSeed(Number(e.target.value) || 0)}
          />
        </label>{' '}
        <label>
          Renderer{' '}
          <select value={rendererId} onChange={(e) => setRendererId(e.target.value)}>
            {renderers.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        {Object.entries(scene.knobs).map(([name, spec]) => (
          <label key={name} style={{ display: 'block' }}>
            {spec.label ?? name}{' '}
            <input
              type="range"
              min={spec.min}
              max={spec.max}
              step={spec.step ?? 1}
              value={k[name]}
              onChange={(e) => setKnobs({ ...k, [name]: Number(e.target.value) })}
            />{' '}
            {k[name]}
          </label>
        ))}
      </fieldset>

      <div role="group" aria-label="Playback">
        <button onClick={() => go(0)}>Restart</button>
        <button onClick={() => go(step - 1)} disabled={step === 0}>
          Step back
        </button>
        <button
          onClick={() =>
            prefersReducedMotion()
              ? go(step >= events.length ? 0 : step + 1)
              : step >= events.length
                ? (setStep(0), setPlaying(true))
                : setPlaying(!playing)
          }
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <button onClick={() => go(step + 1)} disabled={step >= events.length}>
          Step forward
        </button>{' '}
        <label>
          Speed{' '}
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </label>{' '}
        <span>
          step {state.step}/{events.length} · tick {state.t}
        </span>
      </div>

      <p aria-live="polite">
        <strong>Caption:</strong> <span data-testid="caption">{state.caption}</span>
      </p>
      {renderer.draw(state, VIEWPORT)}
      <p>
        Metrics so far: {state.metrics.ticks} ticks · cost {state.metrics.cost} · rework{' '}
        {state.metrics.rework} · defects caught {state.metrics.defectsCaught}
        {state.metrics.latency !== undefined && ` · latency ${state.metrics.latency} ms`}
        {state.metrics.quality !== undefined && ` · quality ${state.metrics.quality}`}
      </p>
      <details>
        <summary>Toy model assumptions</summary>
        <ul>
          {scene.assumptions.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </details>
      <h2>Event log</h2>
      <ol data-testid="event-log" style={{ fontFamily: 'monospace', fontSize: 12 }}>
        {events.map((e, i) => (
          <li
            key={i}
            style={{ opacity: i < step ? 1 : 0.4, fontWeight: i === step - 1 ? 'bold' : undefined }}
          >
            {JSON.stringify(e)}
          </li>
        ))}
      </ol>
    </main>
  )
}
