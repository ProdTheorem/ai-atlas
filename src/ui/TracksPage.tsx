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
  PICKER,
  recommendTrack,
  trackSections,
  trackStats,
  type Track,
} from '../core/tracks.ts'
import { AREA_COLOURS, areaLabel } from './areas.ts'
import { prefersReducedMotion } from './motion.ts'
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

function Picker({ tracks }: { tracks: Track[] }) {
  const [answers, setAnswers] = useState<(number | undefined)[]>([])
  const pick = recommendTrack(
    answers,
    tracks.map((t) => t.id),
  )
  const track = tracks.find((t) => t.id === pick)
  return (
    <section aria-label="Help me choose" className="track-picker">
      <h2>Help me choose</h2>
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
        </p>
      )}
    </section>
  )
}

export function TracksPage({ concepts, goals, tracks }: Props) {
  return (
    <main className="tracks fade-in">
      <h1>Tracks</h1>
      <p>Choose a specialization. Each track strings goal paths together, novice to expert.</p>
      <ul className="track-cards">
        {tracks.map((t) => {
          const s = trackStats(t, goals, concepts)
          return (
            <li key={t.id} className="track-card">
              <h2>
                <Link to={`/tracks/${t.id}`}>{t.title}</Link>
              </h2>
              <p className="side-muted">{t.role}</p>
              <p className="track-label">You’ll be able to</p>
              <ul>
                {t.outcomes.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
              <Areas areas={s.areas} />
              <p className="track-meta">
                {s.lessons} lessons · {s.time}
              </p>
            </li>
          )
        })}
      </ul>
      <Picker tracks={tracks} />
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
  return (
    <main className="track fade-in">
      <p className="side-muted">
        <Link to="/tracks">Tracks</Link>
      </p>
      <h1>{track.title}</h1>
      <p className="goal-aim">{track.role}</p>
      <p className="track-meta">
        {s.lessons} lessons · {s.time}
      </p>
      <Areas areas={s.areas} />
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
              {sec.stages.map((st) => (
                <div key={st.stage} className="goal-stage">
                  <h3>{st.title}</h3>
                  <ol>
                    {st.ids.map((cid) => (
                      <li key={cid}>
                        <Link to={`/c/${cid}`}>{concepts.get(cid)?.title ?? cid}</Link>
                        {concepts.get(cid) && (
                          <span className="side-muted">: {concepts.get(cid)!.takeaway}</span>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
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
