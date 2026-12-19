// Comparison lanes (FR-3): every lane of a scene plays in sync on one tick clock, then a results strip compares them.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import {
  METRIC_BETTER,
  resolveKnobs,
  simulate,
  type Knobs,
  type MetricName,
  type Scene,
} from '../core/scene.ts'
import { stateAt } from '../core/state.ts'
import { prefersReducedMotion } from './motion.ts'
import { renderers } from './renderers/index.ts'
import { Reveal } from './Reveal.tsx'
import { lessonKey } from './keys.ts'

const TICK_MS = 600
const SEEDS = 20
const METRIC_HELP: Record<string, string> = {
  ticks: 'How long the lane takes, in simulation steps. Lower is faster.',
  cost: "Total spend in the scene's own units (model calls, tool calls). Lower is cheaper.",
  rework: 'Times work had to be redone or a wrong turn fixed. Lower is better.',
  defectsCaught:
    'Problems a checkpoint stopped before they shipped. Higher means more were caught.',
  latency: 'Wall-clock time the user waits, in milliseconds on the critical path. Lower is faster.',
  quality: "Good outcomes, such as correct answers, in the scene's own points. Higher is better.",
}
const VIEWPORT = { width: 480, height: 200 }
const METRIC_LABEL: Record<string, string> = {
  ticks: 'Time (steps)',
  cost: 'Cost (units)',
  rework: 'Rework loops',
  defectsCaught: 'Defects caught by the gate',
  latency: 'Latency (ms)',
  quality: 'Quality (points)',
}

export type Predict = {
  prompt: string
  metric?: MetricName
  choices?: { text: string; lane: 'without' | 'with' | 'tie' }[]
}
/** An absent optional metric (latency, quality) reads as 0. */
const val = (m: Partial<Record<MetricName, number>>, k: MetricName) => m[k] ?? 0
/** Is going from a to b better, worse or the same on metric k? */
const direction = (k: MetricName, a: number, b: number) =>
  a === b ? 'same' : (METRIC_BETTER[k] === 'higher') === b > a ? 'better' : 'worse'
const TIE = 'tie'
/** Drop a trailing full stop so labels can sit inside a sentence. */
const bare = (s: string) => s.replace(/[.\s]+$/, '')

/** The concept page's steps. The scene owns Predict, Watch and Result; the page owns the rest. */
export type Step = 'hook' | 'predict' | 'watch' | 'result' | 'check' | 'next'

/**
 * The scene part of the guided flow: Predict → Watch → Result, then the lesson's end screen.
 * It stays mounted for the whole lesson and shows only the current step, so the run survives
 * moving between steps.
 */
export function Comparison({
  scene,
  predict,
  step,
  onStep,
  onFinished,
  onPredicted,
  hint,
  afterResults,
  finale,
}: {
  scene: Scene
  predict?: Predict
  step: Step
  onStep: (s: Step) => void
  /** Told whether the run has reached its end, so the page can allow Continue. */
  onFinished?: (done: boolean) => void
  /** Told, once a run ends after a prediction, whether the prediction was right. */
  onPredicted?: (right: boolean) => void
  /** Shown on Watch before Start: what to look for. */
  hint?: ReactNode
  /** Shown on Result under the table: takeaway and explanation. */
  afterResults?: ReactNode
  /** The end screen (Next card); a "Try a failure case" row follows it. */
  finale?: ReactNode
}) {
  // Seed and knobs live in the URL (?seed=2&difficulty=5), so a setup can be shared as a link.
  const [params, setParams] = useSearchParams()
  const { state: routerState } = useLocation()
  const [seed, setSeed] = useState(() => Number(params.get('seed')) || 1)
  const [knobs, setKnobs] = useState<Knobs>(() => {
    const init: Knobs = {}
    for (const name of Object.keys(scene.knobs)) {
      const v = params.get(name)
      if (v !== null && v.trim() !== '' && Number.isFinite(Number(v))) init[name] = Number(v)
    }
    return init
  })
  const [copied, setCopied] = useState(false)
  const [tick, setTick] = useState(-1) // -1 = nothing has happened yet
  const [playing, setPlaying] = useState(false) // nothing plays until the reader presses Start
  // The renderer picker is a developer tool: it shows only with ?dev in the URL.
  const showStyle = params.has('dev')
  const [rendererId, setRendererId] = useState(renderers[0].id)
  const renderer = renderers.find((r) => r.id === rendererId) ?? renderers[0]
  const [nudge, setNudge] = useState(false)
  const k = resolveKnobs(scene, knobs)
  const timelines = useMemo(() => simulate(scene, seed, knobs), [scene, seed, knobs])
  const lanes = Object.entries(timelines)
  const end = Math.max(...lanes.map(([, tl]) => tl.metrics.ticks))
  const finished = tick >= end
  const finishedRef = useRef(finished)
  finishedRef.current = finished

  useEffect(() => {
    const next = new URLSearchParams(params)
    next.set('seed', String(seed))
    for (const [name, v] of Object.entries(k)) next.set(name, String(v))
    if (step !== 'hook' || params.has('step')) next.set('step', step) // params may lag the step
    if (next.toString() !== params.toString())
      setParams(next, { replace: true, state: routerState }) // keeps the map view for "Back to map"
  }, [seed, knobs]) // eslint-disable-line react-hooks/exhaustive-deps
  // A pick only selects; Lock in commits it (Enter and Space on a radio never move on by themselves).
  const [pick, setPick] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)
  const guess = locked ? pick : null
  const [exploring, setExploring] = useState(false)
  const latest = useRef({ step, end })
  useEffect(() => {
    latest.current = { step, end }
  })
  useEffect(() => {
    // On Result, a setting change shows that setup's results at once; elsewhere it returns to a paused start.
    setTick(latest.current.step === 'result' ? latest.current.end : -1)
    setPlaying(false)
    setCopied(false)
    setPick(null)
    setLocked(false)
    setNudge(false)
  }, [seed, knobs]) // any change returns to a paused start
  useEffect(() => {
    if (!playing) return
    if (finished) {
      setPlaying(false)
      return
    }
    const id = setTimeout(() => setTick((t) => t + 1), TICK_MS)
    return () => clearTimeout(id)
  }, [playing, tick, finished])
  useEffect(() => onFinished?.(finished), [finished]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (latest.current.step === 'watch' && !finishedRef.current && lessonKey(e) === 'forward')
        go(latest.current.end)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (name: string, v: number) => setKnobs({ ...k, [name]: v })
  // Reduced motion: Start/Play steps once per press and never autoplays.
  const go = (t: number) => {
    setPlaying(false)
    setTick(Math.max(-1, Math.min(end, t)))
  }
  const pres = scene.presentation
  const [a, b] = lanes.map(([, tl]) => tl)
  const label = (m: string) => pres?.metricLabels?.[m as MetricName] ?? METRIC_LABEL[m] ?? m
  const short = (n: string) => (pres?.laneLabels[n] ?? n).replace(/ \(.*\)$/, '')
  const [many, setMany] = useState<Record<string, Partial<Record<MetricName, number>>> | null>(null)
  useEffect(() => setMany(null), [knobs, scene])
  const runMany = () => {
    const sums: Record<string, Partial<Record<MetricName, number>>> = {}
    for (let sd = 1; sd <= SEEDS; sd++) {
      for (const [name, tl] of Object.entries(simulate(scene, sd, knobs))) {
        const row = (sums[name] ??= {})
        for (const [m, v] of Object.entries(tl.metrics) as [MetricName, number][])
          row[m] = (row[m] ?? 0) + v / SEEDS
      }
    }
    setMany(sums)
  }
  // Predict-then-reveal: the reader picks the lane that comes out ahead on one metric before Start.
  const metric = predict?.metric ?? 'ticks'
  const metricName = label(metric)
    .replace(/ \(.*\)$/, '')
    .toLowerCase()
  const prompt =
    predict?.prompt ?? `Before you press Start: which lane will do better on ${metricName}?`
  const actual =
    a && b
      ? {
          same: TIE,
          better: lanes[1][0],
          worse: lanes[0][0],
        }[direction(metric, val(a.metrics, metric), val(b.metrics, metric))]
      : TIE
  useEffect(() => {
    if (finished && guess) onPredicted?.(guess === actual)
  }, [finished, guess, actual]) // eslint-disable-line react-hooks/exhaustive-deps
  // Choices are outcome sentences mapped to a lane; without them the radios are the lane names.
  const laneOf = { without: lanes[0]?.[0], with: lanes[1]?.[0], tie: TIE }
  const options = predict?.choices
    ? [
        ...predict.choices.map((c) => ({ value: laneOf[c.lane], label: c.text })),
        ...(predict.choices.some((c) => c.lane === 'tie')
          ? []
          : [{ value: TIE, label: 'About the same' }]),
      ]
    : [
        ...lanes.map(([n]) => ({ value: n, label: short(n) })),
        { value: TIE, label: 'About the same' },
      ]
  const choiceLabel = (c: string) => options.find((o) => o.value === c)?.label ?? short(c)
  const knobInput = ([name, spec]: [string, Scene['knobs'][string]]) => (
    <label key={name} style={{ display: 'block' }}>
      {spec.label ?? name}{' '}
      <input
        type="range"
        min={spec.min}
        max={spec.max}
        step={spec.step ?? 1}
        value={k[name]}
        onChange={(e) => set(name, Number(e.target.value))}
      />{' '}
      {k[name]}
    </label>
  )
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`)
  const metricsShown = pres?.metrics ?? ['ticks', 'cost', 'rework']
  const playLabel = playing ? 'Pause' : tick < 0 ? 'Start' : finished ? 'Replay' : 'Play'
  const play = () => {
    if (tick < 0 && !guess && !playing) setNudge(true)
    else setNudge(false)
    return prefersReducedMotion()
      ? go(finished ? -1 : tick + 1)
      : finished
        ? (setTick(-1), setPlaying(true))
        : setPlaying(!playing)
  }

  // The one live region: silent while autoplaying, one message per manual step, the verdict once on finish.
  const nudgeText =
    'Tip: go back and pick a prediction first, so the results can show how close you were. You can still watch without one.'
  const announce = nudge
    ? nudgeText
    : step !== 'watch' || playing || tick < 0
      ? ''
      : finished
        ? `Finished. ${pres?.verdict(timelines) ?? ''}`
        : `Step ${tick} of ${end}. ` +
          lanes
            .map(([name, tl]) => {
              const now = tl.events.filter((e) => e.t === tick)
              const text = now.length
                ? now.map((e) => e.caption).join(' ')
                : stateAt(tl.events, tl.events.filter((e) => e.t <= tick).length).caption
              return `${short(name)}: ${text}`
            })
            .join(' ')
  const failureRow = (repredict: boolean) =>
    pres && pres.failures.length > 0 ? (
      <div role="group" aria-label="Failure cases" className="row failures">
        <span>Try a failure case:</span>
        {pres.failures.map((f) => (
          <button
            key={f.label}
            aria-pressed={k[f.knob] === f.value}
            onClick={() => {
              setKnobs({ ...k, [f.knob]: f.value })
              if (repredict) onStep('predict') // predict again for the new setup
            }}
          >
            {f.label}
          </button>
        ))}
      </div>
    ) : null
  return (
    <section aria-label="Comparison scene">
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true" data-testid="live">
        {announce}
      </p>
      <div className="step step-predict" hidden={step !== 'predict'}>
        <h2 id="step-predict" tabIndex={-1}>
          Predict
        </h2>
        <fieldset className="predict" data-testid="predict" disabled={tick >= 0}>
          <legend className="sr-only">Your prediction</legend>
          <p>{prompt}</p>
          <div className="row">
            {options.map(({ value: c, label }) => (
              <label key={c}>
                <input
                  type="radio"
                  name="predict"
                  value={c}
                  checked={pick === c}
                  onChange={() => {
                    setPick(c)
                    setNudge(false)
                  }}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <button
            type="button"
            className="primary"
            data-testid="lock-in"
            disabled={pick === null}
            onClick={() => {
              setLocked(true)
              onStep('watch')
            }}
          >
            Lock in
          </button>
        </fieldset>
      </div>

      <div className="step" hidden={step !== 'watch'}>
        <h2 id="step-watch" tabIndex={-1}>
          Watch
        </h2>
        {guess && (
          <p className="pick-beat" data-testid="pick-beat">
            <span aria-hidden="true">●</span> Locked in: {bare(choiceLabel(guess))}.{' '}
            {tick < 0 ? 'Press Start to see if you are right.' : 'Watch to see if you are right.'}
          </p>
        )}
        {hint && <div className="watch-hint">{hint}</div>}
        {nudge && <p className="nudge">{nudgeText}</p>}
      </div>

      {/* The stage: both lanes side by side when there is room, narration inside, controls docked under. */}
      <div
        className="stage"
        data-testid="stage"
        hidden={!(step === 'watch' || (step === 'result' && exploring))}
      >
        <div className="lanes">
          {lanes.map(([name, tl]) => {
            const upTo = tl.events.filter((e) => e.t <= tick)
            const state = stateAt(tl.events, upTo.length)
            // Before Start, draw the scene's first frame (everything placed at t=0) so the panel is not empty.
            const idle =
              tick < 0 ? stateAt(tl.events, tl.events.filter((e) => e.t === 0).length) : state
            const now = tl.events.filter((e) => e.t === tick)
            return (
              <div key={name} className="lane" data-testid={`lane-${name}`}>
                <h3>{pres?.laneLabels[name] ?? name}</h3>
                {renderer.draw(idle, VIEWPORT)}
                {tick < 0 ? (
                  <p className="cost-idle">Cost counts up here once you press Start.</p>
                ) : (
                  <p>Cost so far: {state.metrics.cost} units</p>
                )}
                <ul className="narration" data-testid={`caption-${name}`}>
                  {(now.length ? now : [{ caption: state.caption }]).map((e, i) => (
                    <li key={i}>{e.caption}</li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
        <div role="group" aria-label="Playback" hidden={step !== 'watch'}>
          <button className="primary" onClick={play}>
            {playLabel}
          </button>
          <button onClick={() => go(tick + 1)} disabled={finished}>
            Step forward
          </button>
          <button onClick={() => go(end)} disabled={finished} data-testid="skip-end">
            Skip to end
          </button>
          <input
            type="range"
            className="scrub timeline"
            data-testid="timeline"
            min={-1}
            max={end}
            step={1}
            value={tick}
            onChange={(e) => go(Number(e.target.value))}
            aria-label="Timeline"
            aria-valuetext={tick < 0 ? 'Not started' : `Tick ${tick} of ${end}`}
            style={{ '--p': (tick + 1) / (end + 1) } as CSSProperties}
          />
          <strong data-testid="status">
            {finished ? 'Finished' : playing ? 'Playing' : tick < 0 ? 'Not started' : 'Paused'}
          </strong>
          <small className="toy">Toy model: an illustration, not a benchmark</small>
        </div>
      </div>
      {step === 'watch' && failureRow(false)}

      <div className="step" hidden={step !== 'result'}>
        <div data-testid="results">
          <h2 id="step-result" tabIndex={-1}>
            Results <small>(this toy model, single run, run #{seed})</small>
          </h2>
          {finished && a && b ? (
            <>
              <p className="verdict">
                <strong>{pres?.verdict(timelines) ?? ''}</strong>
              </p>
              {guess && (
                <p
                  className={`outcome-chip ${guess === actual ? 'right' : 'wrong'}`}
                  data-testid="outcome-chip"
                >
                  <span aria-hidden="true">{guess === actual ? '✓' : '✗'}</span>{' '}
                  {guess === actual
                    ? `You called it: ${bare(choiceLabel(actual))}.`
                    : `You picked ${bare(choiceLabel(guess))}. The answer: ${bare(choiceLabel(actual))}.`}
                </p>
              )}
              {step === 'result' && (
                <Reveal
                  rows={[
                    ...lanes.map(([n, tl]) => ({
                      id: n,
                      label: short(n),
                      value: val(tl.metrics, metric),
                    })),
                    ...(guess === TIE || actual === TIE
                      ? [{ id: TIE, label: 'About the same' }]
                      : []),
                  ]}
                  winner={actual}
                  guess={guess}
                  metricName={label(metric)}
                  summary={
                    guess
                      ? `You picked ${bare(choiceLabel(guess))}${predict?.choices ? '' : ` to do better on ${metricName}`}; actual: ${bare(choiceLabel(actual))}.`
                      : undefined
                  }
                />
              )}
              <table>
                <thead>
                  <tr>
                    <th></th>
                    <th>{short(lanes[0][0])}</th>
                    <th>{short(lanes[1][0])}</th>
                    <th>Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {metricsShown
                    .filter((m) => m !== metric || metricsShown.length < 2) // the bars above show this one
                    .map((m) => (
                      <tr key={m}>
                        <th title={METRIC_HELP[m]}>{label(m)}</th>
                        <td>{val(a.metrics, m)}</td>
                        <td>{val(b.metrics, m)}</td>
                        <td
                          className={`diff-${direction(m, val(a.metrics, m), val(b.metrics, m))}`}
                          data-testid={`diff-${m}`}
                        >
                          {sign(val(b.metrics, m) - val(a.metrics, m))}
                          <span className="sr-only">
                            {' '}
                            ({direction(m, val(a.metrics, m), val(b.metrics, m))})
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </>
          ) : (
            <p>Results appear when playback ends.</p>
          )}
        </div>

        {afterResults}

        <details
          className="drawer"
          data-testid="explore"
          onToggle={(e) => setExploring(e.currentTarget.open)}
        >
          <summary>Explore the model</summary>
          <p className="hint">
            Change a setting and the results above update for it. The scene shows above while this
            is open.
          </p>
          <fieldset>
            <legend>Knobs</legend>
            {Object.entries(scene.knobs).map(knobInput)}
            {showStyle && (
              <label>
                Style{' '}
                <select value={rendererId} onChange={(e) => setRendererId(e.target.value)}>
                  {renderers.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
            )}{' '}
            <label>
              Run #{' '}
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value) || 0)}
              />
            </label>{' '}
            <button
              onClick={() => {
                void navigator.clipboard?.writeText(window.location.href)
                setCopied(true)
              }}
            >
              {copied ? 'Link copied' : 'Copy link to this setup'}
            </button>
          </fieldset>
          <div className="row" role="group" aria-label="Scrub">
            <button onClick={() => go(tick - 1)} disabled={tick < 0}>
              Step back
            </button>
            <span>
              tick {Math.max(tick, 0)}/{end}
            </span>
            <input
              type="range"
              className="scrub"
              min={0}
              max={end}
              step={1}
              value={Math.max(tick, 0)}
              onChange={(e) => go(Number(e.target.value))}
              aria-label="Playback progress"
            />
          </div>
          <div className="row">
            <button onClick={runMany}>Run {SEEDS} seeds and average</button>
          </div>
          {many && a && b && (
            <table data-testid="many-seeds">
              <caption>
                Average over seeds 1 to {SEEDS} with the current knobs (the same toy model, not a
                benchmark)
              </caption>
              <thead>
                <tr>
                  <th></th>
                  <th>{short(lanes[0][0])}</th>
                  <th>{short(lanes[1][0])}</th>
                </tr>
              </thead>
              <tbody>
                {metricsShown.map((m) => (
                  <tr key={m}>
                    <th title={METRIC_HELP[m]}>{label(m)}</th>
                    <td>{val(many[lanes[0][0]], m).toFixed(1)}</td>
                    <td>{val(many[lanes[1][0]], m).toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <details>
            <summary>Metric glossary</summary>
            <dl>
              {metricsShown.map((m) => (
                <div key={m}>
                  <dt>{label(m)}</dt>
                  <dd>{METRIC_HELP[m] ?? ''}</dd>
                </div>
              ))}
            </dl>
          </details>
          <details>
            <summary>Toy model assumptions</summary>
            <ul>
              {scene.assumptions.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </details>
        </details>
      </div>

      <div className="step" hidden={step !== 'next'}>
        {finale}
        {failureRow(true)}
      </div>
    </section>
  )
}
