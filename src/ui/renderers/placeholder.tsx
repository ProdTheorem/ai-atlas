// Placeholder renderer (FR-8.3): plain circles, boxes and labels. No styling work until M5.
import type { ActorState } from '../../core/state.ts'
import { sceneLabel, type Renderer } from './renderer.ts'

const AGENT_Y = 50
const BOX_Y = 150

function layout(actors: ActorState[], width: number) {
  const pos = new Map<string, { x: number; y: number }>()
  const rows = [actors.filter((a) => a.kind === 'agent'), actors.filter((a) => a.kind !== 'agent')]
  rows.forEach((row, r) =>
    row.forEach((a, i) =>
      pos.set(a.id, { x: ((i + 1) * width) / (row.length + 1), y: r === 0 ? AGENT_Y : BOX_Y }),
    ),
  )
  return pos
}

export const placeholderRenderer: Renderer = {
  id: 'placeholder',
  name: 'Placeholder shapes',
  draw(state, { width, height }) {
    const pos = layout(state.actors, width)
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
            id="arrow"
            viewBox="0 0 10 10"
            refX="10"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M0,0 L10,5 L0,10 z" />
          </marker>
        </defs>
        {state.actors.map((a) => {
          const p = pos.get(a.id)!
          const o = a.owner && pos.get(a.owner)
          return o && a.kind !== 'agent' ? (
            <line
              key={`own-${a.id}`}
              x1={o.x}
              y1={o.y + 20}
              x2={p.x}
              y2={p.y - 18}
              stroke="var(--muted)"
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
              stroke="black"
              strokeDasharray="4"
              markerEnd="url(#arrow)"
            />
          ) : null
        })}
        {state.actors.map((a) => {
          const p = pos.get(a.id)!
          return (
            <g key={a.id} transform={`translate(${p.x},${p.y})`} textAnchor="middle" fontSize="12">
              {a.kind === 'agent' ? (
                <circle r="20" fill="white" stroke="black" />
              ) : (
                <rect
                  x="-40"
                  y="-18"
                  width="80"
                  height="36"
                  fill="white"
                  stroke="black"
                  strokeDasharray={a.kind === 'gate' ? '3' : undefined}
                />
              )}
              <text y={a.kind === 'agent' ? 34 : 4}>{a.id}</text>
              <text y={a.kind === 'agent' ? 47 : 32} fill="var(--muted)">
                {a.status}
              </text>
            </g>
          )
        })}
      </svg>
    )
  },
}
