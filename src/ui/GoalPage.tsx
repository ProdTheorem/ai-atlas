// "Start from a goal" pages (issue #84): an aim, a novice → practitioner → expert path, and who does it.
import { Link, useParams } from 'react-router-dom'
import { goalStages, type Goal } from '../core/goals.ts'
import type { Practitioner } from '../core/practitioners.ts'
import type { Concept } from '../core/registry.ts'

type Props = { concepts: Map<string, Concept>; goals: Goal[]; people: Practitioner[] }

export function GoalPage({ concepts, goals, people }: Props) {
  const id = useParams().id
  const goal = goals.find((g) => g.id === id)
  if (!goal)
    return (
      <main>
        <h1>Goal not found</h1>
        <Link to="/">Home</Link>
      </main>
    )
  const who = goal.practitioners.map((id) => people.find((p) => p.id === id)!).filter(Boolean)
  return (
    <main className="goal">
      <p className="side-muted">Start from a goal</p>
      <h1>{goal.title}</h1>
      <p className="goal-aim">{goal.aim}</p>
      <ol aria-label="Path" className="goal-path">
        {goalStages(goal).map((s) => (
          <li key={s.stage} aria-label={s.title} className="goal-stage">
            <h2>{s.title}</h2>
            <ol>
              {s.ids.map((id) => (
                <li key={id}>
                  <Link to={`/c/${id}`}>{concepts.get(id)?.title ?? id}</Link>
                  {concepts.get(id) && (
                    <span className="side-muted">: {concepts.get(id)!.takeaway}</span>
                  )}
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
      <section aria-label="Practitioners">
        <h2>Who does this</h2>
        {who.length ? (
          <ul>
            {who.map((p) => (
              <li key={p.id}>
                <Link to={`/?layer=people&who=${p.id}`}>{p.name}</Link>
                <span className="side-muted">: {p.blurb}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="side-muted">No practitioners tagged for this goal yet.</p>
        )}
      </section>
    </main>
  )
}
