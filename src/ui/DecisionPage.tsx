// Decision card /d/:id (#159) and side-by-side compare /compare?a=&b= (#169, first slice).
import { useMemo, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import type { Concept } from '../core/registry.ts'
import type { Scene } from '../core/scene.ts'
import { decisionFor, DECISION_SEEDS, type Decision, type MetricRow } from '../core/decision.ts'
import { usePageTitle } from './pageTitle.ts'
import './decision.css'

type Props = { concepts: Map<string, Concept>; scenes: Map<string, Scene> }

const winnerText = (m: MetricRow, d: Decision) =>
  m.winner === 'tie'
    ? 'tie'
    : `${m.winner === 'with' ? d.lanes?.with : d.lanes?.without} ${m.better === 'lower' ? 'lower' : 'higher'}`

function Metric({ m, d }: { m: MetricRow; d: Decision }) {
  return (
    <span className="dc-metric">
      <span>
        {d.lanes?.without}: <b>{m.without}</b>
      </span>
      <span>
        {d.lanes?.with}: <b>{m.with}</b>
      </span>
      <small className={`dc-win dc-win-${m.winner}`}>{winnerText(m, d)}</small>
    </span>
  )
}

const List = ({ items }: { items: string[] }) =>
  items.length === 1 ? (
    <p>{items[0]}</p>
  ) : (
    <ul>
      {items.map((s) => (
        <li key={s}>{s}</li>
      ))}
    </ul>
  )

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="dc-part">
      <h2>{title}</h2>
      {children}
    </section>
  )
}

export function DecisionPage({ concepts, scenes }: Props) {
  const id = useParams().id ?? ''
  const concept = concepts.get(id)
  const d = useMemo(() => concept && decisionFor(concept, scenes.get(id)), [concept, scenes, id])
  usePageTitle(d ? `${d.title}: decision card` : 'Card not found', d?.verdict)
  if (!d)
    return (
      <main>
        <h1>Card not found</h1>
        <Link to="/">Home</Link>
      </main>
    )
  return (
    <main className="decision" data-testid="decision-card">
      <p className="dc-kicker">Decision card</p>
      <h1>{d.title}</h1>
      <p className="dc-verdict">{d.verdict}</p>
      <div className="dc-grid">
        {d.when.length > 0 && (
          <Part title="When to use">
            <List items={d.when} />
          </Part>
        )}
        {d.whenNot.length > 0 && (
          <Part title="When not to">
            <List items={d.whenNot} />
          </Part>
        )}
        {d.key && (
          <Part title={`Key metric: ${d.key.label}`}>
            <Metric m={d.key} d={d} />
            <p className="dc-note">
              Toy-model average over {DECISION_SEEDS} runs at default settings; {d.key.better} is
              better.
            </p>
          </Part>
        )}
        {d.failure ? (
          <Part title="Failure mode">
            <p>{d.failure.question}</p>
            <p className="dc-fix">
              <b>Fix:</b> {d.failure.answer}
            </p>
          </Part>
        ) : (
          d.watch.length > 0 && (
            <Part title="Watch for">
              <List items={d.watch} />
            </Part>
          )
        )}
      </div>
      {d.sources.length > 0 && (
        <Part title="Sources">
          <ul className="dc-sources">
            {d.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.author}
                </a>{' '}
                ({s.date})
              </li>
            ))}
          </ul>
        </Part>
      )}
      <p className="dc-actions">
        <Link className="button primary" to={`/c/${d.id}`}>
          See why →
        </Link>
        <Link to={`/compare?a=${d.id}`}>Compare with another</Link>
      </p>
    </main>
  )
}

function Picker({
  label,
  value,
  concepts,
  onPick,
}: {
  label: string
  value: string
  concepts: Concept[]
  onPick: (id: string) => void
}) {
  return (
    <label className="dc-pick">
      {label}
      <select value={value} onChange={(e) => onPick(e.target.value)}>
        <option value="">Choose a lesson…</option>
        {concepts.map((c) => (
          <option key={c.id} value={c.id}>
            {c.title}
          </option>
        ))}
      </select>
    </label>
  )
}

const Lines = ({ items }: { items: string[] }) =>
  items.length ? <List items={items} /> : <span className="dc-note">—</span>

export function ComparePage({ concepts, scenes }: Props) {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const sorted = useMemo(
    () => [...concepts.values()].sort((x, y) => x.title.localeCompare(y.title)),
    [concepts],
  )
  const ids = [params.get('a') ?? '', params.get('b') ?? ''].map((i) =>
    concepts.has(i) ? i : '',
  ) as [string, string]
  const ds = ids.map((i) => (i ? decisionFor(concepts.get(i)!, scenes.get(i)) : undefined))
  const [a, b] = ds
  usePageTitle(a && b ? `${a.title} vs ${b.title}` : 'Compare')
  const pick = (slot: 0 | 1, id: string) => {
    const next = [...ids]
    next[slot] = id
    const q = new URLSearchParams()
    if (next[0]) q.set('a', next[0])
    if (next[1]) q.set('b', next[1])
    nav(`/compare?${q}`, { replace: true })
  }
  const metricNames = [
    ...new Set([...(a?.metrics ?? []), ...(b?.metrics ?? [])].map((m) => m.name)),
  ]
  const row = (label: string, cell: (d: Decision) => ReactNode) => (
    <tr key={label}>
      <th scope="row">{label}</th>
      {ds.map((d, i) => (
        <td key={i}>{d ? cell(d) : null}</td>
      ))}
    </tr>
  )
  return (
    <main className="decision compare" data-testid="compare">
      <h1>Compare two lessons</h1>
      <div className="dc-picks">
        <Picker label="First" value={ids[0]} concepts={sorted} onPick={(i) => pick(0, i)} />
        <Picker label="Second" value={ids[1]} concepts={sorted} onPick={(i) => pick(1, i)} />
      </div>
      {(a || b) && (
        <table className="dc-table">
          <thead>
            <tr>
              <th />
              {ds.map((d, i) => (
                <th key={i} scope="col">
                  {d ? <Link to={`/d/${d.id}`}>{d.title}</Link> : '—'}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {row('Verdict', (d) => d.verdict)}
            {row('When to use', (d) => (
              <Lines items={d.when} />
            ))}
            {row('When not to', (d) => (
              <Lines items={d.whenNot} />
            ))}
            {row('Key metric', (d) =>
              d.key ? (
                <>
                  {d.key.label}
                  <Metric m={d.key} d={d} />
                </>
              ) : (
                '—'
              ),
            )}
            {metricNames.map((name) =>
              row(
                [a, b].flatMap((d) => d?.metrics.filter((m) => m.name === name) ?? [])[0].label,
                (d) => {
                  const m = d.metrics.find((x) => x.name === name)
                  return m ? <Metric m={m} d={d} /> : <span className="dc-note">not measured</span>
                },
              ),
            )}
            {row('Failure mode', (d) => d.failure?.question ?? '—')}
            {row('Lesson', (d) => (
              <Link to={`/c/${d.id}`}>See why →</Link>
            ))}
          </tbody>
        </table>
      )}
      <p className="dc-note">
        Metrics are toy-model averages over {DECISION_SEEDS} runs at default settings, each lesson
        in its own units: compare directions, not raw numbers across lessons.
      </p>
    </main>
  )
}
