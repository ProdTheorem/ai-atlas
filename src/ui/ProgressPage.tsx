// "Your progress" (issue #120): lessons done per area, area badges, a few milestones. No streaks or points.
import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { Concept } from '../core/registry.ts'
import type { Category } from '../core/schema.ts'
import { AREA_COLOURS, areaLabel } from './areas.ts'
import {
  exportProgress,
  groupCounts,
  milestones,
  progressStore,
  useProgress,
  type Group,
} from './progress.ts'
import { areaTree, flyTo } from './Sidebar.tsx'
import './progress.css'

/** Areas as progress groups, in schema order. */
export const areaGroups = (concepts: Map<string, Concept>): Group[] =>
  areaTree(concepts).map((a) => ({
    id: a.id,
    title: areaLabel(a.id),
    ids: a.concepts.map((c) => c.id),
  }))

export function ProgressPage({
  concepts,
  tracks = [],
}: {
  concepts: Map<string, Concept>
  /** Extension point for Tracks (issue #119): pass them in and each complete one earns a badge. */
  tracks?: Group[]
}) {
  const p = useProgress()
  const [confirm, setConfirm] = useState(false)
  const areas = groupCounts(p, areaGroups(concepts)).filter((a) => a.total > 0)
  const trackCounts = groupCounts(p, tracks)
  const done = Object.keys(p.done).filter((id) => concepts.has(id)).length
  // The first track the reader has started but not finished, and its next lesson.
  const started = trackCounts.find((t) => t.done > 0 && !t.complete)
  const contId = started?.ids.find((i) => !(i in p.done))
  const cont = started && contId ? { id: contId, track: started.title } : undefined
  const badges = [
    ...areas.filter((a) => a.complete).map((a) => ({ ...a, kind: 'Area' })),
    ...trackCounts.filter((t) => t.complete).map((t) => ({ ...t, kind: 'Track' })),
  ]
  const exportHref = `data:application/json;charset=utf-8,${encodeURIComponent(exportProgress(p))}`

  return (
    <main className="progress-page">
      <h1>Your progress</h1>
      <p data-testid="progress-summary">
        {done} of {concepts.size} lessons done · {p.right.length} predictions right
      </p>
      <p className="side-muted">
        A lesson counts as done when you finish its Check step. Saved in this browser only.
      </p>

      {cont && (
        <p>
          <Link className="button primary" to={`/c/${cont.id}`} data-testid="continue-track">
            Continue your track: {cont.track} · {concepts.get(cont.id)?.title}
          </Link>
        </p>
      )}

      <section aria-labelledby="pp-badges">
        <h2 id="pp-badges">Badges</h2>
        <ul className="pp-badges">
          {[
            ...areas.map((a) => ({ ...a, kind: 'Area' })),
            ...trackCounts.map((t) => ({ ...t, kind: 'Track' })),
          ].map((b) => (
            <li
              key={`${b.kind}-${b.id}`}
              className={b.complete ? 'pp-badge fade-in' : 'pp-badge pp-badge-todo'}
              data-testid={b.complete ? `badge-${b.id}` : `badge-todo-${b.id}`}
              style={
                {
                  '--c': (b.kind === 'Area' && AREA_COLOURS[b.id as Category]) || 'var(--accent)',
                } as CSSProperties
              }
            >
              <span aria-hidden="true">{b.complete ? '✓' : '○'}</span> {b.title}
              <small>
                {' '}
                · {b.kind} {b.complete ? 'complete' : 'not yet earned'}
              </small>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="pp-milestones">
        <h2 id="pp-milestones">Milestones</h2>
        <ul className="pp-milestones">
          {milestones(p, areas).map((m) => (
            <li key={m.id} data-testid={`milestone-${m.id}`} data-reached={m.reached || undefined}>
              <span aria-hidden="true">{m.reached ? '✓' : '○'}</span> {m.label}
              <span className="sr-only">{m.reached ? ' (reached)' : ' (not yet)'}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="pp-areas">
        <h2 id="pp-areas">Areas</h2>
        <ul className="pp-areas">
          {areas.map((a) => (
            <li key={a.id} data-testid={`pp-area-${a.id}`}>
              <Link to={flyTo(a.id as Category)}>{a.title}</Link>
              <span className="pp-count">
                {a.done}/{a.total}
              </span>
              <span
                className="pp-bar"
                aria-hidden="true"
                style={
                  {
                    '--p': a.done / a.total,
                    '--c': AREA_COLOURS[a.id as Category],
                  } as CSSProperties
                }
              />
            </li>
          ))}
        </ul>
      </section>

      {trackCounts.length > 0 && (
        <section aria-labelledby="pp-tracks">
          <h2 id="pp-tracks">Tracks</h2>
          <ul className="pp-areas">
            {trackCounts.map((t) => (
              <li key={t.id} data-testid={`pp-track-${t.id}`}>
                <Link to={`/tracks/${t.id}`}>{t.title}</Link>
                <span className="pp-count">
                  {t.done}/{t.total}
                </span>
                <span
                  className="pp-bar"
                  aria-hidden="true"
                  style={{ '--p': t.total ? t.done / t.total : 0 } as CSSProperties}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="pp-data">
        <h2 id="pp-data">Your data</h2>
        <div className="pp-actions">
          <a className="button" href={exportHref} download="ai-atlas-progress.json">
            Export as JSON
          </a>
          {confirm ? (
            <>
              <span>Clear all progress in this browser?</span>
              <button
                onClick={() => {
                  progressStore.reset()
                  setConfirm(false)
                }}
              >
                Yes, reset
              </button>
              <button onClick={() => setConfirm(false)}>Cancel</button>
            </>
          ) : (
            <button onClick={() => setConfirm(true)}>Reset progress</button>
          )}
        </div>
      </section>
    </main>
  )
}
