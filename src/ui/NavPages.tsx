// Section pages reached from the sidebar (issue #56): the area tree. (Paths moved into Tracks, #123.)
import { Link } from 'react-router-dom'
import type { Concept } from '../core/registry.ts'
import { AREA_COLOURS, areaLabel } from './areas.ts'
import { areaTree, flyTo } from './Sidebar.tsx'

type Props = { concepts: Map<string, Concept> }

export function AreasPage({ concepts }: Props) {
  return (
    <main>
      <h1>Areas</h1>
      <p>The learning areas of the Atlas. Open one to fly the map to it.</p>
      {areaTree(concepts).map((a) => (
        <section key={a.id} aria-label={areaLabel(a.id)}>
          <h2>
            <span
              aria-hidden="true"
              className="side-dot"
              style={{ borderColor: AREA_COLOURS[a.id] }}
            />
            <Link to={flyTo(a.id)}>
              {areaLabel(a.id)} · {a.concepts.length}
            </Link>
          </h2>
          {a.concepts.length ? (
            <ul>
              {a.concepts.map((c) => (
                <li key={c.id}>
                  <Link to={`/c/${c.id}`}>{c.title}</Link>: {c.takeaway}
                </li>
              ))}
            </ul>
          ) : (
            <p className="side-muted">Unexplored: no lessons yet.</p>
          )}
        </section>
      ))}
    </main>
  )
}
