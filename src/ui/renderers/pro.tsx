// "Pro" renderer (M5): flat dark-purple cards, status colours, a checkpoint gate. Same Renderer interface, no glow.
import type { ActorState } from '../../core/state.ts'
import { sceneLabel, type Renderer } from './renderer.ts'

/** Every value is a CSS variable from themes.css, so scenes follow the chosen theme. */
export const theme = {
  bg: 'var(--map-bg)',
  panel: 'var(--surface)',
  line: 'var(--map-line)',
  violet: 'var(--accent)',
  violetSoft: 'var(--accent-soft)',
  text: 'var(--text)',
  muted: 'var(--muted)',
  ok: 'var(--ok)',
  okBg: 'var(--ok-bg)',
  okLine: 'var(--ok-line)',
  bad: 'var(--bad)',
  badBg: 'var(--bad-bg)',
  badLine: 'var(--bad-line)',
  warn: 'var(--warn)',
}

type Tone = { fill: string; stroke: string; ink: string }
const NEUTRAL: Tone = { fill: theme.panel, stroke: theme.line, ink: theme.muted }

/** Status words come from state.ts; anything unknown stays neutral. */
export function toneOf(status: string): Tone {
  if (/passed|done|merged/.test(status))
    return { fill: theme.okBg, stroke: theme.okLine, ink: theme.ok }
  if (/failed/.test(status)) return { fill: theme.badBg, stroke: theme.badLine, ink: theme.bad }
  if (/waiting/.test(status)) return { fill: theme.panel, stroke: theme.warn, ink: theme.warn }
  if (/working|progress|merging|messaging/.test(status))
    return { fill: 'var(--working-bg)', stroke: theme.violet, ink: theme.violetSoft }
  return NEUTRAL
}

function Glyph({ status }: { status: string }) {
  const c = toneOf(status).ink
  if (/passed|done|merged/.test(status))
    return (
      <path
        d="M-7 0l5 5 9-10"
        stroke={c}
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )
  if (/failed/.test(status))
    return <path d="M-6-6l12 12M6-6l-12 12" stroke={c} strokeWidth="2.2" strokeLinecap="round" />
  return <circle r="3" fill={c} />
}

function Agent({ a }: { a: ActorState }) {
  const t = toneOf(a.status === 'idle' || a.status === 'assigned' ? '' : a.status)
  return (
    <g>
      <rect
        x="-24"
        y="-24"
        width="48"
        height="48"
        rx="12"
        fill={t.fill}
        stroke={t.stroke}
        strokeWidth="1.5"
      />
      <path
        d="M0-10l9 5v10l-9 5-9-5v-10z"
        fill="none"
        stroke={theme.violetSoft}
        strokeWidth="1.6"
      />
      <circle r="3" fill={theme.violetSoft} />
    </g>
  )
}

function Gate({ a }: { a: ActorState }) {
  const t = toneOf(a.status)
  return (
    <g>
      <rect
        x="-22"
        y="-24"
        width="44"
        height="48"
        rx="8"
        fill={theme.panel}
        stroke={theme.line}
        strokeDasharray="3 4"
      />
      <rect
        x="-17"
        y="-20"
        width="6"
        height="40"
        rx="2"
        fill={t.stroke === NEUTRAL.stroke ? theme.violet : t.stroke}
      />
      <rect
        x="11"
        y="-20"
        width="6"
        height="40"
        rx="2"
        fill={t.stroke === NEUTRAL.stroke ? theme.violet : t.stroke}
      />
      <g transform="translate(0 -1)">
        <Glyph status={a.status} />
      </g>
    </g>
  )
}

function Card({ a, w }: { a: ActorState; w: number }) {
  const t = toneOf(a.status)
  return (
    <g>
      <rect
        x={-w / 2}
        y="-18"
        width={w}
        height="36"
        rx="9"
        fill={t.fill}
        stroke={t.stroke}
        strokeWidth="1.2"
      />
      <g transform="translate(0 0)">
        <Glyph status={a.status} />
      </g>
    </g>
  )
}

export const proRenderer: Renderer = {
  id: 'pro',
  name: 'Pro (dark purple)',
  draw(state, { width, height }) {
    const agents = state.actors.filter((a) => a.kind === 'agent')
    const gates = state.actors.filter((a) => a.kind === 'gate')
    const rest = state.actors.filter((a) => a.kind !== 'agent' && !gates.includes(a))
    const pos = new Map<string, { x: number; y: number }>()
    const row = (list: ActorState[], y: number) =>
      list.forEach((a, i) => pos.set(a.id, { x: ((i + 1) * width) / (list.length + 1), y }))
    row([...agents, ...gates], 56) // gates are fixed checkpoints beside the agents
    row(rest, height - 62)
    const cardW = Math.max(30, Math.min(64, width / (rest.length + 1) - 8))
    const mk = `pro-arrow-${state.step}`
    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={sceneLabel(state)}
      >
        <defs>
          <marker
            id={mk}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path
              d="M2 1L8 5L2 9"
              fill="none"
              stroke={theme.warn}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </marker>
        </defs>
        <rect
          width={width}
          height={height}
          rx="12"
          fill={theme.bg}
          stroke={theme.line}
          strokeWidth="0.5"
        />
        {state.actors.map((a) => {
          const p = pos.get(a.id)!,
            o = a.owner && pos.get(a.owner)
          return o && a.kind !== 'agent' ? (
            <line
              key={`o-${a.id}`}
              x1={o.x}
              y1={o.y + 26}
              x2={p.x}
              y2={p.y - 22}
              stroke={theme.line}
              strokeWidth="1.5"
              strokeDasharray="2 5"
            />
          ) : null
        })}
        {state.arrows.map(({ from, to }) => {
          const a = pos.get(from),
            b = pos.get(to)
          return a && b ? (
            <line
              key={`${from}-${to}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={theme.warn}
              strokeWidth="1.6"
              strokeDasharray="4 4"
              markerEnd={`url(#${mk})`}
            />
          ) : null
        })}
        {state.actors.map((a) => {
          const p = pos.get(a.id)!
          return (
            <g
              key={a.id}
              className="scene-actor"
              style={{ transform: `translate(${p.x}px, ${p.y}px)` }}
              textAnchor="middle"
              fontSize="12"
              fontFamily="var(--font)"
            >
              {a.kind === 'agent' ? (
                <Agent a={a} />
              ) : a.kind === 'gate' ? (
                <Gate a={a} />
              ) : (
                <Card a={a} w={cardW} />
              )}
              <text y={a.kind === 'agent' ? 40 : 38} fill={theme.text} fontSize="12">
                {a.id
                  .replace(/^(step|output|subtask)-/, '$1 ')
                  .replace(/^(\w+) (\d+)$/, (_m, w, n) =>
                    rest.length > 6 ? `${w[0]}${n}` : `${w} ${n}`,
                  )}
              </text>
              <text y={a.kind === 'agent' ? 53 : 51} fill={toneOf(a.status).ink} fontSize="12">
                {a.status}
              </text>
            </g>
          )
        })}
      </svg>
    )
  },
}
