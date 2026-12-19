// Tracks (issue #119): role cards, a "Help me choose" picker, and one page per track whose sections
// are the existing goal paths plus a few extra lessons. Since #123 old goal links land on a goal's
// section here, so each goal section also says who does it.
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import type { Goal } from '../core/goals.ts'
import type { Practitioner } from '../core/practitioners.ts'
import type { Concept } from '../core/registry.ts'
import {
  goalAnchor,
  nextUnfinished,
  pickReasons,
  PICKER,
  recommendTrack,
  trackSections,
  trackProgress,
  trackStats,
  type Track,
} from '../core/tracks.ts'
import { AREA_COLOURS, areaLabel } from './areas.ts'
import { prefersReducedMotion } from './motion.ts'
import { isDone, useProgress } from './progress.ts'
import { GlossText } from './Term.tsx'
import './tracks.css'

type Props = { concepts: Map<string, Concept>; goals: Goal[]; tracks: Track[] }

function Areas({ areas }: { areas: Concept['category'][] }) {
  return (
    <ul className="track-areas" aria-label="Areas">
      {areas.map((a) => (
        <li key={a} style={{ borderColor: AREA_COLOURS[a] }}>
          {areaLabel(a)}
        </li>
      ))}
    </ul>
  )
}

/** "n of N" with a thin bar; the bar is decoration, the words carry the meaning. */
function Meter({ done, total }: { done: number; total: number }) {
  return (
    <div className="track-meter" data-testid="track-meter">
      <span>
        {done} of {total} done
      </span>
      <span className="track-bar" aria-hidden="true">
        <span style={{ width: `${total ? (100 * done) / total : 0}%` }} />
      </span>
    </div>
  )
}

function Picker({
  answers,
  setAnswers,
  tracks,
}: {
  answers: (number | undefined)[]
  setAnswers: (f: (a: (number | undefined)[]) => (number | undefined)[]) => void
  tracks: Track[]
}) {
  const pick = recommendTrack(
    answers,
    tracks.map((t) => t.id),
  )
  const track = tracks.find((t) => t.id === pick)
  return (
    <section aria-label="Help me choose" className="track-picker">
      <h2>Not sure? Answer 3 questions</h2>
      {PICKER.map((q, i) => (
        <fieldset key={q.id}>
          <legend>{q.question}</legend>
          {q.options.map((o, j) => (
            <label key={o.label}>
              <input
                type="radio"
                name={`pick-${q.id}`}
                checked={answers[i] === j}
                onChange={() => setAnswers((a) => Object.assign([...a], { [i]: j }))}
              />
              {o.label}
            </label>
          ))}
        </fieldset>
      ))}
      {track && (
        <p role="status" className="track-pick fade-in" key={track.id}>
          Try <Link to={`/tracks/${track.id}`}>{track.title}</Link>: {track.role}
          <br />
          <span className="side-muted">
            It matches: {pickReasons(answers, track.id).join('; ')}.
          </span>
        </p>
      )}
    </section>
  )
}

export function TracksPage({ concepts, goals, tracks }: Props) {
  const progress = useProgress()
  const [answers, setAnswers] = useState<(number | undefined)[]>([])
  const pick = recommendTrack(
    answers,
    tracks.map((t) => t.id),
  )
  return (
    <main className="tracks fade-in">
      <h1>Tracks</h1>
      <p>Choose a specialization. Each track strings goal paths together, novice to expert.</p>
      <Picker answers={answers} setAnswers={setAnswers} tracks={tracks} />
      <ul className="track-cards">
        {tracks.map((t) => {
          const s = trackStats(t, goals, concepts)
          return (
            <li key={t.id} className="track-card" data-recommended={t.id === pick ? '' : undefined}>
              {t.id === pick && <p className="track-badge">Recommended for you</p>}
              <h2>
                <Link to={`/tracks/${t.id}`}>{t.title}</Link>
              </h2>
              <p className="side-muted">{t.role}</p>
              <p className="track-label">You’ll be able to</p>
              <ul>
                {t.outcomes.map((o) => (
                  <li key={o}>
                    <GlossText text={o} />
                  </li>
                ))}
              </ul>
              <Areas areas={s.areas} />
              <p className="track-meta">
                {s.lessons} lessons · {s.time}
              </p>
              <Meter {...trackProgress(t, goals, concepts, (id) => isDone(progress, id))} />
            </li>
          )
        })}
      </ul>
    </main>
  )
}

export function TrackPage({
  concepts,
  goals,
  tracks,
  people = [],
}: Props & { people?: Practitioner[] }) {
  const id = useParams().id
  const progress = useProgress()
  const hash = useLocation().hash.slice(1)
  const track = tracks.find((t) => t.id === id)
  // Scroll to a goal's section (`#goal-<id>`); jump instead of glide under reduced motion.
  useEffect(() => {
    if (!hash) return
    document.getElementById(hash)?.scrollIntoView?.({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    })
  }, [hash, id])
  if (!track)
    return (
      <main>
        <h1>Track not found</h1>
        <Link to="/tracks">All tracks</Link>
      </main>
    )
  const s = trackStats(track, goals, concepts)
  const tp = trackProgress(track, goals, concepts, (cid) => isDone(progress, cid))
  const nextId = nextUnfinished(tp.ids, (cid) => isDone(progress, cid))
  const nextTitle = nextId ? concepts.get(nextId)?.title : undefined
  const state = { track: track.id }
  return (
    <main className="track fade-in">
      <p className="side-muted">
        <Link to="/tracks">Tracks</Link>
      </p>
      <h1>{track.title}</h1>
      <p className="goal-aim">
        <GlossText text={track.role} />
      </p>
      <p className="track-meta">
        {s.lessons} lessons · {s.time}
      </p>
      <Areas areas={s.areas} />
      <Meter done={tp.done} total={tp.total} />
      {nextId ? (
        <Link to={`/c/${nextId}`} state={state} className="button primary track-continue">
          {tp.done ? 'Continue' : 'Start'}: {nextTitle}
        </Link>
      ) : (
        tp.total > 0 && <p className="track-done">Track complete. Pick any lesson to revisit it.</p>
      )}
      <ol aria-label="Track path" className="goal-path">
        {trackSections(track, goals).map((sec) => {
          const goal = goals.find((g) => g.id === sec.goal)
          const who = (goal?.practitioners ?? [])
            .map((pid) => people.find((p) => p.id === pid))
            .filter((p): p is Practitioner => !!p)
          return (
            <li
              key={sec.title}
              id={sec.goal && goalAnchor(sec.goal)}
              aria-label={sec.title}
              className="track-section"
              data-target={sec.goal && hash === goalAnchor(sec.goal) ? '' : undefined}
            >
              <h2>{sec.title}</h2>
              {sec.aim && <p className="side-muted">{sec.aim}</p>}
              {sec.stages.map((st, si) => {
                // Later stages stay folded (titles only) until the stage before is finished.
                const earlier = sec.stages.slice(0, si).flatMap((x) => x.ids)
                const locked = earlier.some((cid) => !isDone(progress, cid) && concepts.has(cid))
                const body = (
                  <ol>
                    {st.ids.map((cid) => (
                      <li key={cid}>
                        {isDone(progress, cid) && (
                          <span className="lesson-check" role="img" aria-label="Done">
                            ✓
                          </span>
                        )}
                        <Link to={`/c/${cid}`} state={state}>
                          {concepts.get(cid)?.title ?? cid}
                        </Link>
                        {concepts.get(cid) && (
                          <span className="side-muted">
                            : <GlossText text={concepts.get(cid)!.takeaway} />
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                )
                return (
                  <div key={st.stage} className="goal-stage">
                    {locked ? (
                      <details>
                        <summary>
                          <h3>
                            {st.title}{' '}
                            <small className="side-muted">({st.ids.length} lessons)</small>
                          </h3>
                        </summary>
                        {body}
                      </details>
                    ) : (
                      <>
                        <h3>{st.title}</h3>
                        {body}
                      </>
                    )}
                  </div>
                )
              })}
              {who.length > 0 && (
                <p className="track-who">
                  Who does this:{' '}
                  {who.map((p, i) => (
                    <span key={p.id}>
                      {i > 0 && ', '}
                      <Link to={`/?layer=people&who=${p.id}`} title={p.blurb}>
                        {p.name}
                      </Link>
                    </span>
                  ))}
                </p>
              )}
            </li>
          )
        })}
      </ol>
    </main>
  )
}
