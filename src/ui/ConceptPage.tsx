import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { GlossText } from './Term.tsx'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { lessonKey } from './keys.ts'
import { reviewDue } from '../core/review.ts'
import type { Concept } from '../core/registry.ts'
import type { Scene } from '../core/scene.ts'
import { Comparison, type Step } from './Comparison.tsx'
import { progressStore, useProgress } from './progress.ts'
import { checkChoices, scoreCheck, type CheckPoolItem } from '../core/check.ts'

/** Minimal lesson rendering: "#" headings and blank-line paragraphs. Real styling waits for M5. */
function Lesson({ text, sub = false }: { text: string; sub?: boolean }) {
  const blocks = text
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean)
  return (
    <>
      {blocks.map((b, i) => {
        if (b.startsWith('- '))
          return (
            <ul key={i}>
              {b.split(/\n(?=- )/).map((li, j) => (
                <li key={j}>{li.replace(/^- /, '').replace(/\n/g, ' ')}</li>
              ))}
            </ul>
          )
        const h = b.match(/^(#{1,3})\s+(.*)$/s)
        if (h) return h[1].length === 1 && !sub ? <h2 key={i}>{h[2]}</h2> : <h3 key={i}>{h[2]}</h3>
        return <p key={i}>{b.replace(/\n/g, ' ')}</p>
      })}
    </>
  )
}

/** Split the lesson at its headings: "Watch for" is the hint before Watch; the rest explains the result. */
const HINT = 'Watch for'
function splitLesson(text: string) {
  const parts = text.split(/^(?=# )/m).filter((p) => p.trim())
  const title = (p: string) => p.match(/^# (.*)/)?.[1].trim() ?? ''
  return {
    hint: parts.filter((p) => title(p) === HINT).join('\n\n'),
    explain: parts
      .filter((p) => title(p) !== HINT)
      .sort((a, b) => (title(a) === 'The idea' ? -1 : title(b) === 'The idea' ? 1 : 0))
      .join('\n\n'),
  }
}

/** The explanation as expandable sections, one per heading, so Result stays short. */
function Sections({ text }: { text: string }) {
  const parts = text.split(/^(?=# )/m).filter((p) => p.trim())
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^# (.*)\n?([\s\S]*)$/)
        return m ? (
          <details key={i} className="more">
            <summary>{m[1].trim()}</summary>
            <Lesson text={m[2]} sub />
          </details>
        ) : (
          <Lesson key={i} text={p} sub />
        )
      })}
    </>
  )
}

/** Check: pick one of a few answers and get feedback; with no distractors, fall back to Show answer. */
function Check({ concept, pool }: { concept: Concept; pool?: readonly CheckPoolItem[] }) {
  const check = concept.check!
  const choices =
    pool || check.wrong
      ? checkChoices(concept.id, concept.category, check.answer, pool ?? [], 2, check.wrong)
      : []
  const [picked, setPicked] = useState<number | null>(null)
  useEffect(() => setPicked(null), [concept.id])
  if (!choices.length)
    return (
      <>
        <p>{check.question}</p>
        <details>
          <summary>Show answer</summary>
          <p>{check.answer}</p>
        </details>
      </>
    )
  const result = picked === null ? null : scoreCheck(choices, picked)
  return (
    <>
      <p>{check.question}</p>
      <ul className="check-choices" data-testid="check-choices">
        {choices.map((c, i) => (
          <li key={c.text}>
            <button
              className={`check-choice${picked !== null && c.right ? ' right' : ''}${picked === i && !c.right ? ' wrong' : ''}`}
              aria-pressed={picked === i}
              disabled={picked !== null && picked !== i && !c.right}
              onClick={() => setPicked(i)}
            >
              {c.text}
            </button>
            {picked !== null && c.why && <small className="check-why">{c.why}</small>}
          </li>
        ))}
      </ul>
      <p role="status" className={`check-feedback ${result?.right ? 'right' : ''}`}>
        {result && (
          <>
            <span aria-hidden="true">{result.right ? '✓' : '✗'}</span> {result.feedback}
          </>
        )}
      </p>
    </>
  )
}

const STEP_LABEL: Record<Step, string> = {
  hook: 'Hook',
  predict: 'Predict',
  watch: 'Watch',
  result: 'Result',
  check: 'Check',
  next: 'Next',
}

/** Enter continues, unless it already means something where focus is. */
const ownsEnter = (t: EventTarget | null) =>
  t instanceof Element &&
  !!t.closest('a, button, input, select, textarea, summary, [contenteditable]')

/** Source notes keep an internal "URL not checked" remark in the data; readers don't see it. */
const readerNote = (note?: string) => {
  const t = note
    ?.replace(/\s*(URL )?not checked( by fetch)?( tonight)?\.?/gi, '')
    .replace(/[\s;]+$/, '')
  return t ? `: ${t}` : ''
}

/** Where the reader goes after this concept: the next stop on a learning path, if any. */
const LEVEL_HELP = {
  intro: 'Intro: what it is and why it matters. Start here.',
  core: 'Core: the trade-offs and failure modes you meet in real work.',
  advanced: 'Advanced: internals and measurement.',
} as const
export type TrackPos = { title: string; at: number; total: number }
export type NextStop = { id: string; title: string; path: string; why?: string; label?: string }

export function ConceptPage({
  concept,
  scene,
  known,
  titles,
  next,
  trackPos,
  mapHref = '/',
  linkState,
  checkPool,
}: {
  concept: Concept
  scene?: Scene
  known?: ReadonlySet<string>
  /** Concept titles by id, so related links read as names. Falls back to the id. */
  titles?: ReadonlyMap<string, string>
  next?: NextStop
  /** Where this lesson sits in the track it was opened from, if any. */
  trackPos?: TrackPos
  /** The map URL to return to, with its zoom, pan and filters. */
  mapHref?: string
  /** Router state carried on concept links, so "Back to map" keeps the map view. */
  linkState?: unknown
  /** Other lessons' Check answers, used as wrong choices in Check. */
  checkPool?: readonly CheckPoolItem[]
}) {
  const navigate = useNavigate()
  const { hint, explain } = splitLesson(concept.lesson)
  const { hook, watchHint } = concept

  // One step on screen at a time. The dots cover the lesson; "next" is the end screen after them.
  const steps: Step[] = [
    'hook',
    ...(scene ? (['predict', 'watch'] as const) : []),
    'result',
    ...(concept.check ? (['check'] as const) : []),
  ]
  const order: Step[] = [...steps, 'next']
  // The step is mirrored in the URL (?step=result): links open it, and back/forward move between steps.
  const [params, setParams] = useSearchParams()
  const { state: routerState } = useLocation()
  const asked = params.get('step') as Step | null
  const urlStep: Step = asked && order.includes(asked) ? asked : 'hook'
  const [step, setStepRaw] = useState<Step>(urlStep)
  const seenUrl = useRef(urlStep)
  const seenStep = useRef(step)
  useEffect(() => {
    // The URL changed (link, back/forward): follow it.
    if (urlStep === seenUrl.current) return
    seenUrl.current = seenStep.current = urlStep
    setStepRaw(urlStep)
  }, [urlStep])
  useEffect(() => {
    // The reader moved: push a history entry so back returns to the previous step.
    if (step === seenStep.current) return
    seenStep.current = seenUrl.current = step
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        n.set('step', step)
        return n
      },
      { state: routerState },
    )
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps
  // Which way the reader moved, so the new step slides in from that side.
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd')
  const setStep = useCallback(
    (s: Step) => {
      setDir(order.indexOf(s) < order.indexOf(step) ? 'back' : 'fwd')
      setStepRaw(s)
    },
    [step], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const [watchDone, setWatchDone] = useState(false)
  const at = order.indexOf(step)
  const continueRef = useRef<HTMLButtonElement>(null)
  // When the Watch run ends, Continue takes focus so Enter carries on, as the hint says.
  useEffect(() => {
    if (step === 'watch' && watchDone) continueRef.current?.focus()
  }, [step, watchDone])
  const canContinue = step !== 'next' && (step !== 'watch' || watchDone)
  const advance = useCallback(() => {
    if (canContinue) setStep(order[at + 1])
  }, [canContinue, at, setStep]) // eslint-disable-line react-hooks/exhaustive-deps

  // Done once the reader moves past the last step (Check, when the lesson has one).
  useEffect(() => {
    if (step === 'next') progressStore.finish(concept.id)
  }, [step, concept.id])
  // Move focus to the new step's heading (not on first load), so Enter and screen readers follow.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    document.getElementById(`step-${step}`)?.focus()
    window.scrollTo?.({ top: 0 })
  }, [step])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.defaultPrevented && !ownsEnter(e.target)) return advance()
      const k = lessonKey(e)
      if (k === 'forward') advance()
      else if (k === 'back' && at > 0) setStep(order[at - 1])
      else if (k === 'next-lesson')
        void navigate(next ? `/c/${next.id}` : mapHref, next ? { state: linkState } : undefined)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [advance, at, setStep, next, mapHref, linkState, navigate]) // eslint-disable-line react-hooks/exhaustive-deps

  const example = concept.example && (
    <section aria-label="Worked example" className="example">
      <h3>A real case</h3>
      <p>{concept.example}</p>
    </section>
  )
  const lanes = Object.values(scene?.presentation?.laneLabels ?? {})
  const hookBody = hook ? (
    <p className="hook-text">{hook}</p>
  ) : (
    (example ?? (
      <p className="hook-text">
        {lanes.length === 2
          ? `Same task, two ways: ${lanes[0]} and ${lanes[1]}. Which comes out ahead?`
          : `What changes when you use ${concept.title.toLowerCase()}?`}
      </p>
    ))
  )
  const watchFor = watchHint ? <p>{watchHint}</p> : hint && <Lesson text={hint} sub />
  const explanation = (
    <section aria-label="What the results mean" className="explain">
      <p className="takeaway">
        <strong>Takeaway:</strong> <GlossText text={concept.takeaway} />
      </p>
      <Sections text={explain} />
      {hook && example && (
        <details className="more">
          <summary>A real case</summary>
          <p>{concept.example}</p>
        </details>
      )}
    </section>
  )
  // One line on why the next stop comes next: the link between the two concepts, if any, and the path.
  const rel = next && concept.links.find((l) => l.to === next.id)?.rel
  const why =
    next &&
    (next.why ??
      (rel
        ? rel.split(' ').length <= 3
          ? `This concept ${rel} it; next stop on the ${next.path} path.`
          : `${rel[0].toUpperCase()}${rel.slice(1)}. Next stop on the ${next.path} path.`
        : `Next stop on the ${next.path} path.`))
  const predictedRight = useProgress().right.includes(concept.id)
  const finale = (
    <nav aria-label="Next" className="next-step" data-testid="next-step">
      <h2 id="step-next" tabIndex={-1}>
        Next
      </h2>
      <div className="finish-recap" data-testid="finish-recap">
        <p>
          <strong>Remember:</strong> {concept.takeaway}
        </p>
        {predictedRight && <p data-testid="finish-predict">You predicted this one right.</p>}
        {trackPos && (
          <p data-testid="finish-track">
            Lesson {trackPos.at} of {trackPos.total} in {trackPos.title}
          </p>
        )}
      </div>
      {next ? (
        <Link className="next-card" to={`/c/${next.id}`} state={linkState}>
          <small>{next.label ?? `Next on this path · ${next.path}`}</small>
          <strong>{next.title}</strong>
          <span>{why}</span>
        </Link>
      ) : (
        <Link className="next-card" to={mapHref}>
          <small>End of this concept</small>
          <strong>Back to map</strong>
          <span>Pick your next concept from the map.</span>
        </Link>
      )}
      {next && (
        <div className="row">
          <Link className="button" to={mapHref}>
            Back to map
          </Link>
        </div>
      )}
    </nav>
  )
  const sources = (
    <section id="sources" aria-label="Sources and related" className="sources-block" tabIndex={-1}>
      {concept.links.length > 0 && (
        <>
          <h3>Related concepts</h3>
          <ul>
            {concept.links.map((l) => (
              <li key={l.to}>
                {known?.has(l.to) ? (
                  <Link to={`/c/${l.to}`} state={linkState}>
                    {titles?.get(l.to) ?? l.to}
                  </Link>
                ) : (
                  `${titles?.get(l.to) ?? l.to} (coming soon)`
                )}
                : {l.rel}
              </li>
            ))}
          </ul>
        </>
      )}
      <h3>Sources</h3>
      <ul>
        {concept.sources.map((s) => (
          <li key={s.url}>
            <a href={s.url}>{s.author}</a> ({s.date}){readerNote(s.note)}
          </li>
        ))}
      </ul>
    </section>
  )

  return (
    <article className="lesson" data-dir={dir}>
      <header>
        <h1>{concept.title}</h1>
        <p className="meta">
          <small>
            {concept.category} · <abbr title={LEVEL_HELP[concept.level]}>{concept.level}</abbr> ·
            reviewed {concept.lastReviewed}
            {reviewDue(concept.lastReviewed) && (
              <strong data-testid="review-due"> · review due</strong>
            )}
          </small>
          {(concept.sources.length > 0 || concept.links.length > 0) && (
            <small>
              {' · '}
              <a
                href="#sources"
                data-testid="sources-link"
                onClick={(e) => {
                  e.preventDefault()
                  document.getElementById('sources')?.scrollIntoView?.({ block: 'start' })
                  document.getElementById('sources')?.focus()
                }}
              >
                Sources ({concept.sources.length}) · Related ({concept.links.length})
              </a>
            </small>
          )}
        </p>
        <ol
          className="progress"
          aria-label="Lesson progress"
          data-testid="progress"
          style={{ '--p': Math.min(1, (at + 1) / steps.length) } as CSSProperties}
        >
          {steps.map((s, i) => (
            <li
              key={s}
              className={i < at ? 'done' : i === at ? 'current' : undefined}
              aria-current={i === at ? 'step' : undefined}
            >
              <span className="sr-only">{STEP_LABEL[s]}</span>
            </li>
          ))}
        </ol>
      </header>

      <section className="step" aria-label="Hook" hidden={step !== 'hook'}>
        <h2 id="step-hook" tabIndex={-1} className="sr-only">
          Hook
        </h2>
        {hookBody}
      </section>

      {scene ? (
        <Comparison
          scene={scene}
          predict={concept.predict}
          step={step}
          onStep={setStep}
          onFinished={setWatchDone}
          onPredicted={(right) => progressStore.predicted(concept.id, right)}
          hint={watchFor}
          afterResults={explanation}
          finale={finale}
        />
      ) : (
        <>
          <div className="step" hidden={step !== 'result'}>
            <h2 id="step-result" tabIndex={-1}>
              The idea
            </h2>
            {watchFor}
            {explanation}
          </div>
          <div className="step" hidden={step !== 'next'}>
            {finale}
          </div>
        </>
      )}

      {concept.check && (
        <section aria-label="Check yourself" className="step check" hidden={step !== 'check'}>
          <h2 id="step-check" tabIndex={-1}>
            Check
          </h2>
          <Check concept={concept} pool={checkPool} />
        </section>
      )}

      {step !== 'next' && (
        <div className="step-actions">
          {at > 0 && <button onClick={() => setStep(order[at - 1])}>Back</button>}
          <button
            className="primary"
            data-testid="continue"
            ref={continueRef}
            onClick={advance}
            disabled={!canContinue}
          >
            {step === 'predict' ? 'Skip prediction' : 'Continue'}
          </button>
          <small className="hint">
            {step === 'watch' && !watchDone
              ? 'Continue opens when the run ends. Skip to end or press → to jump there.'
              : 'Or press Enter or →. ← goes back, N opens the next lesson.'}
          </small>
        </div>
      )}
      {sources}
    </article>
  )
}
