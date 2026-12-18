// The lesson star on the galaxy map: one flat shape, styled by the theme tokens (issue #37, #130).
// Refined: plain dots in the area colour. Paper atlas and Dusk ink: ink-stroked dots, with a pen slash on unfinished ones.
import type { ReactElement } from 'react'

export function Star({
  x,
  y,
  r,
  colour,
  hollow = false,
}: {
  id?: string
  x: number
  y: number
  r: number
  colour: string
  /** An unfinished lesson (issue #120): an open dot in the area colour; the finished one is filled. */
  hollow?: boolean
}): ReactElement {
  const k = r * 0.14
  return (
    <g data-done={hollow ? 'false' : undefined}>
      <circle
        cx={x}
        cy={y}
        r={r}
        fill={hollow ? 'var(--node-open-fill)' : colour}
        stroke={hollow ? colour : 'var(--node-stroke)'}
        strokeWidth={hollow ? Math.max(k, 0.8) : 'var(--node-stroke-w)'}
        style={hollow ? undefined : { strokeWidth: `calc(var(--node-stroke-w) * ${r / 7}px)` }}
      />
      {hollow && (
        <path
          className="star-slash"
          d={`M${x - r * 0.55},${y + r * 0.55} L${x + r * 0.55},${y - r * 0.55}`}
          stroke={colour}
          strokeWidth={Math.max(k, 0.8)}
          style={{ display: 'var(--node-slash)' }}
        />
      )}
    </g>
  )
}

/** A deterministic scatter of faint background stars across [-W, 2W] x [-H, 2H]. */
export function backdrop(W: number, H: number, n = 200) {
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return Array.from({ length: n }, () => ({
    x: -W + rnd() * 3 * W,
    y: -H + rnd() * 3 * H,
    r: 0.6 + rnd() * 1.4,
    o: 0.15 + rnd() * 0.5,
  }))
}
