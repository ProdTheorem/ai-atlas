import { Link } from 'react-router-dom'
import { reviewDue } from '../core/review.ts'
import type { Concept } from '../core/registry.ts'
import type { Scene } from '../core/scene.ts'
import { Comparison } from './Comparison.tsx'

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

/** Split the lesson at its headings: the explanation comes before the scene, the rest after it. */
const BEFORE = new Set(['The idea', 'Watch for'])
function splitLesson(text: string) {
  const parts = text.split(/^(?=# )/m).filter((p) => p.trim())
  const title = (p: string) => p.match(/^# (.*)/)?.[1].trim() ?? ''
  return {
    before: parts
      .filter((p) => BEFORE.has(title(p)))
      .sort((a, b) => (title(a) === 'The idea' ? -1 : title(b) === 'The idea' ? 1 : 0))
      .join('\n\n'),
    after: parts.filter((p) => !BEFORE.has(title(p))).join('\n\n'),
  }
}

/** Where the reader goes after this concept: the next stop on a learning path, if any. */
export type NextStop = { id: string; title: string; path: string }

export function ConceptPage({
  concept,
  scene,
  known,
  titles,
  next,
  mapHref = '/',
  linkState,
}: {
  concept: Concept
  scene?: Scene
  known?: ReadonlySet<string>
  /** Concept titles by id, so related links read as names. Falls back to the id. */
  titles?: ReadonlyMap<string, string>
  next?: NextStop
  /** The map URL to return to, with its zoom, pan and filters. */
  mapHref?: string
  /** Router state carried on concept links, so "Back to map" keeps the map view. */
  linkState?: unknown
}) {
  const { before, after } = splitLesson(concept.lesson)
  const example = concept.example && (
    <section aria-label="Worked example" className="example">
      <h3>A real case</h3>
      <p>{concept.example}</p>
    </section>
  )
  return (
    <article>
      <h1>{concept.title}</h1>
      <p>
        <strong>Takeaway:</strong> {concept.takeaway}
      </p>
      <p>
        <small>
          {concept.category} · {concept.level} · reviewed {concept.lastReviewed}
          {reviewDue(concept.lastReviewed) && (
            <strong data-testid="review-due"> · review due</strong>
          )}
        </small>
      </p>
      <Lesson text={before} />
      {scene ? (
        <>
          <Comparison scene={scene} predict={concept.predict} intro={example} />
          {after && (
            <section aria-label="What the results mean">
              <Lesson text={after} sub />
            </section>
          )}
        </>
      ) : (
        <>
          {example}
          <Lesson text={after} />
        </>
      )}
      {concept.check && (
        <section aria-label="Check yourself" className="check">
          <h2 id="step-check">Check</h2>
          <p>{concept.check.question}</p>
          <details>
            <summary>Show answer</summary>
            <p>{concept.check.answer}</p>
          </details>
        </section>
      )}
      <nav aria-label="Next" className="next-step" data-testid="next-step">
        <h2 id="step-next">Next</h2>
        <div className="row">
          {next && (
            <Link className="button primary" to={`/c/${next.id}`} state={linkState}>
              Next on this path: {next.title} <small>({next.path})</small>
            </Link>
          )}
          <Link className="button" to={mapHref}>
            Back to map
          </Link>
        </div>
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
      </nav>
      <footer>
        <h2>Sources</h2>
        <ul>
          {concept.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url}>{s.author}</a> ({s.date}){s.note ? `: ${s.note}` : ''}
            </li>
          ))}
        </ul>
      </footer>
    </article>
  )
}
