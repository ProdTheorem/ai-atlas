// "People & repos" map layer (issue #83): practitioners on an outer ring, thin lines to the concepts they use,
// and a side panel with their practices and a "Learn like X" path.
import { Link } from 'react-router-dom'
import {
  buildPeopleRing,
  conceptsOf,
  learnLike,
  usersOf,
  type Practitioner,
} from '../core/practitioners.ts'
import type { Concept } from '../core/registry.ts'
import { AREA_COLOURS } from './areas.ts'
import { theme } from './renderers/pro.tsx'

/** Zoom that fits the ring around all areas. */
export const PEOPLE_K = 0.66
/** At most this many lines from one practitioner, so the map stays readable. */
export const MAX_LINES = 8
const FONT = 'var(--font)'

export type Selection = { who?: string; uses?: string }

type OverlayProps = {
  people: Practitioner[]
  concepts: Map<string, Concept>
  pos: Map<string, { x: number; y: number }>
  W: number
  H: number
  s: number
  sel: Selection
  select: (sel: Selection) => void
}

export function PeopleOverlay({ people, concepts, pos, W, H, s, sel, select }: OverlayProps) {
  const ring = buildPeopleRing(
    people.map((p) => p.id),
    { cx: W / 2, cy: H / 2, rx: W / 2 + 10, ry: H / 2 + 40 },
  )
  const slot = new Map(ring.map((r) => [r.id, r]))
  const who = people.find((p) => p.id === sel.who)
  const lit = new Set(who ? conceptsOf(who).slice(0, MAX_LINES) : sel.uses ? [sel.uses] : [])
  // Lit concept labels go above the dot, or below it when that would overlap a label already placed.
  const labelY = new Map<string, number>()
  const boxes: { x: number; y: number; w: number }[] = []
  for (const id of [...lit].sort((a, b) => pos.get(a)!.x - pos.get(b)!.x)) {
    const p = pos.get(id)!,
      w = concepts.get(id)!.title.length * 7.5 * s
    const free = (y: number) =>
      boxes.every((b) => Math.abs(b.y - y) > 16 * s || Math.abs(b.x - p.x) > (b.w + w) / 2 + 4 * s)
    const y = [-9, 20, -27, 38, -45, 56, -63, 74].map((d) => p.y + d * s).find(free) ?? p.y - 9 * s
    boxes.push({ x: p.x, y, w })
    labelY.set(id, y)
  }
  const users = new Set(sel.uses ? usersOf(people, sel.uses).map((p) => p.id) : [])
  const lines: [string, string][] = who
    ? [...lit].map((c) => [who.id, c])
    : [...users].map((u) => [u, sel.uses!])
  const any = !!who || !!sel.uses
  return (
    <g data-testid="people-layer">
      {lines.map(([p, c]) => {
        const a = slot.get(p)!,
          b = pos.get(c)!
        return (
          <line
            key={`${p}-${c}`}
            data-testid="people-line"
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={theme.violetSoft}
            strokeWidth={1 * s}
            opacity="0.7"
          />
        )
      })}
      {[...concepts.values()].map((c) => {
        const p = pos.get(c.id)!,
          on = lit.has(c.id)
        const pick = () => select(sel.uses === c.id ? {} : { uses: c.id })
        return (
          <g
            key={c.id}
            role="button"
            tabIndex={0}
            aria-label={`${c.title}: show who uses it`}
            aria-pressed={sel.uses === c.id}
            data-testid={`pconcept-${c.id}`}
            style={{ cursor: 'pointer' }}
            opacity={on ? 1 : any ? 0.3 : 0.55}
            onClick={pick}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick())}
          >
            <title>{c.title}</title>
            <circle cx={p.x} cy={p.y} r={9 * s} fill="transparent" />
            <circle
              cx={p.x}
              cy={p.y}
              r={(on ? 5 : 3.5) * s}
              fill={AREA_COLOURS[c.category]}
              stroke={on ? theme.text : 'none'}
              strokeWidth={1 * s}
            />
            {on && (
              <text
                x={p.x}
                y={labelY.get(c.id)}
                textAnchor="middle"
                fontSize={15 * s}
                fill={theme.text}
                fontFamily={FONT}
                stroke={theme.bg}
                strokeWidth={3 * s}
                paintOrder="stroke"
              >
                {c.title}
              </text>
            )}
          </g>
        )
      })}
      {people.map((p) => {
        const r = slot.get(p.id)!,
          on = sel.who === p.id || users.has(p.id),
          size = 13 * s
        const pick = () => select(sel.who === p.id ? {} : { who: p.id })
        // Name beside the node, on the outer side; near the top or bottom it goes inside the ring.
        const c = Math.cos(r.angle),
          side = Math.abs(c) > 0.3 ? Math.sign(c) : 0
        const label = side
          ? {
              x: r.x + side * (size + 6 * s),
              y: r.y + 6 * s,
              anchor: side > 0 ? ('start' as const) : ('end' as const),
            }
          : {
              x: r.x,
              y: Math.sin(r.angle) < 0 ? r.y + size + 20 * s : r.y - size - 10 * s,
              anchor: 'middle' as const,
            }
        return (
          <g
            key={p.id}
            role="button"
            tabIndex={0}
            aria-label={`${p.name} (${p.kind}): show practices`}
            aria-pressed={sel.who === p.id}
            data-testid={`person-${p.id}`}
            style={{ cursor: 'pointer' }}
            opacity={any && !on ? 0.5 : 1}
            onClick={pick}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick())}
          >
            {p.kind === 'repo' ? (
              <rect
                x={r.x - size}
                y={r.y - size}
                width={size * 2}
                height={size * 2}
                rx={3 * s}
                fill={on ? theme.violet : theme.panel}
                stroke={theme.violetSoft}
                strokeWidth={1.2 * s}
              />
            ) : (
              <circle
                cx={r.x}
                cy={r.y}
                r={size}
                fill={on ? theme.violet : theme.panel}
                stroke={theme.violetSoft}
                strokeWidth={1.2 * s}
              />
            )}
            <text
              x={r.x}
              y={r.y + 4 * s}
              textAnchor="middle"
              fontSize={12 * s}
              fill={theme.text}
              fontFamily={FONT}
            >
              {initials(p)}
            </text>
            <text
              x={label.x}
              y={label.y}
              textAnchor={label.anchor}
              fontSize={18 * s}
              fill={theme.text}
              fontFamily={FONT}
            >
              {p.name}
            </text>
          </g>
        )
      })}
    </g>
  )
}

const initials = (p: Practitioner) =>
  p.kind === 'repo'
    ? p.name.split('/')[0].slice(0, 2).toUpperCase()
    : p.name
        .split(' ')
        .map((w) => w[0])
        .join('')

type PanelProps = {
  people: Practitioner[]
  concepts: Map<string, Concept>
  sel: Selection
  select: (sel: Selection) => void
  back: { map: string }
}

export function PeoplePanel({ people, concepts, sel, select, back }: PanelProps) {
  const who = people.find((p) => p.id === sel.who)
  const used = sel.uses ? concepts.get(sel.uses) : undefined
  if (!who && !used && !sel.who) return null
  if (!who && !used)
    return (
      <aside className="people-panel" aria-label="Unknown person">
        <button className="people-close" aria-label="Close panel" onClick={() => select({})}>
          ×
        </button>
        <h2>Not on the map</h2>
        <p>No person or repo called “{sel.who}” is mapped here. Pick someone from the ring.</p>
      </aside>
    )
  const chip = (id: string) => (
    <Link key={id} to={`/c/${id}`} state={back} className="chip">
      <span
        aria-hidden="true"
        className="chip-dot"
        style={{ background: AREA_COLOURS[concepts.get(id)!.category] }}
      />
      {concepts.get(id)!.title}
    </Link>
  )
  return (
    <aside className="people-panel" aria-label={who ? who.name : `Who uses ${used!.title}`}>
      <button className="people-close" aria-label="Close panel" onClick={() => select({})}>
        ×
      </button>
      {who ? (
        <>
          <h2>{who.name}</h2>
          <section className="learn-like-box">
            <h3>{learnLike(who).title}</h3>
            <ol className="learn-like" data-testid="learn-like">
              {learnLike(who).ids.map((id) => (
                <li key={id}>
                  <Link to={`/c/${id}`} state={back}>
                    {concepts.get(id)!.title}
                  </Link>
                </li>
              ))}
            </ol>
            {learnLike(who).ids[0] && (
              <Link
                className="button start-learning"
                to={`/c/${learnLike(who).ids[0]}`}
                state={back}
              >
                Start: {concepts.get(learnLike(who).ids[0])!.title}
              </Link>
            )}
          </section>
          <p className="people-meta">
            {who.kind === 'repo' ? 'Repo' : 'Person'} · {who.handle} · {who.avenue}
          </p>
          <p>{who.blurb}</p>
          <h3>Practices</h3>
          <ul className="practices">
            {who.practices.map((x) => (
              <li key={x.name}>
                <strong>{x.name}</strong>
                <p>{x.why}</p>
                <div className="chips">{x.concepts.map(chip)}</div>
                <p className="source">
                  <a href={x.source.url} target="_blank" rel="noreferrer">
                    Source
                  </a>
                  , {x.source.date}
                  {x.source.note && <>. {x.source.note}</>}
                </p>
              </li>
            ))}
          </ul>
          <p className="people-meta">Last reviewed {who.lastReviewed}</p>
        </>
      ) : (
        <>
          <h2>{used!.title}</h2>
          <p>{used!.takeaway}</p>
          <h3>Who uses it</h3>
          <ul className="practices">
            {usersOf(people, used!.id).map((p) => (
              <li key={p.id}>
                <button className="link" onClick={() => select({ who: p.id })}>
                  {p.name}
                </button>
                :{' '}
                {p.practices
                  .filter((x) => x.concepts.includes(used!.id))
                  .map((x) => x.name)
                  .join('; ')}
              </li>
            ))}
          </ul>
          <Link to={`/c/${used!.id}`} state={back}>
            Open the lesson
          </Link>
        </>
      )}
    </aside>
  )
}
