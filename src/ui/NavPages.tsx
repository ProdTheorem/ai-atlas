// Section pages reached from the sidebar (issue #56): learning paths and the area tree.
import { Link } from 'react-router-dom'
import type { LearningPath } from '../core/graph.ts'
import type { Concept } from '../core/registry.ts'
import { AREA_COLOURS, areaLabel } from './areas.ts'
import { areaTree, flyTo } from './Sidebar.tsx'

type Props = { concepts: Map<string, Concept> }

export function PathsPage({ concepts, paths }: Props & { paths: LearningPath[] }) {
  return (
    <main>
      <h1>Paths</h1>
      <p>Guided routes through the map. Each step builds on the one before.</p>
      {paths.map((p) => {
        const steps = p.ids.filter((id) => concepts.has(id))
        return (
          <section key={p.title} aria-label={p.title}>
            <h2>
              {p.title} <small className="side-muted">· {steps.length} steps</small>
            </h2>
            <ol>
              {steps.map((id) => (
                <li key={id}>
                  <Link to={`/c/${id}`}>{concepts.get(id)!.title}</Link>
                </li>
              ))}
            </ol>
          </section>
        )
      })}
    </main>
  )
}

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
