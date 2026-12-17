// Star prototypes for the galaxy map. Purely decorative SVG; each variant draws at (x, y) with radius r.
import type { ReactElement } from 'react'

export const STAR_VARIANTS = ['sparkle', 'orb', 'twinkle', 'crystal', 'classic'] as const
export type StarVariant = (typeof STAR_VARIANTS)[number]
export const DEFAULT_STAR: StarVariant = 'sparkle'

/** Points of an n-pointed star: outer radius r, inner radius r * inner. */
function points(x: number, y: number, r: number, n: number, inner: number) {
  return Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI * i) / n - Math.PI / 2,
      rr = i % 2 ? r * inner : r
    return `${(x + Math.cos(a) * rr).toFixed(2)},${(y + Math.sin(a) * rr).toFixed(2)}`
  }).join(' ')
}

export function Star({
  id,
  x,
  y,
  r,
  colour,
  variant = DEFAULT_STAR,
  panel = '#17141f',
  hollow = false,
}: {
  id: string
  x: number
  y: number
  r: number
  colour: string
  variant?: StarVariant
  panel?: string
  /** An unfinished lesson (issue #120): a flat outline in the area colour, no halo or core. */
  hollow?: boolean
}): ReactElement {
  if (hollow)
    return (
      <g data-done="false">
        <polygon
          points={points(x, y, r * 1.5, 4, 0.3)}
          fill={panel}
          stroke={colour}
          strokeWidth={Math.max(r * 0.16, 0.6)}
          strokeLinejoin="round"
        />
      </g>
    )
  const glow = `glow-${id}`
  const halo = (
    <>
      <defs>
        <radialGradient id={glow}>
          <stop offset="0%" stopColor={colour} stopOpacity="0.9" />
          <stop offset="35%" stopColor={colour} stopOpacity="0.35" />
          <stop offset="100%" stopColor={colour} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={x} cy={y} r={r * 2.6} fill={`url(#${glow})`} />
    </>
  )
  switch (variant) {
    case 'orb':
      return (
        <g>
          {halo}
          <circle cx={x} cy={y} r={r * 0.6} fill="#fff" fillOpacity="0.92" />
          <circle cx={x} cy={y} r={r * 0.6} fill={colour} fillOpacity="0.35" />
        </g>
      )
    case 'twinkle':
      return (
        <g>
          {halo}
          <polygon
            className="twinkle"
            points={points(x, y, r * 1.5, 4, 0.22)}
            fill="#fff"
            style={{ transformOrigin: `${x}px ${y}px` }}
          />
          <circle cx={x} cy={y} r={r * 0.3} fill={colour} />
        </g>
      )
    case 'crystal':
      return (
        <g>
          {halo}
          <polygon
            points={points(x, y, r * 1.2, 5, 0.45)}
            fill={colour}
            stroke="#fff"
            strokeOpacity="0.7"
            strokeWidth={r * 0.08}
            strokeLinejoin="round"
          />
        </g>
      )
    case 'classic':
      return (
        <g>
          <circle cx={x} cy={y} r={r} fill={panel} stroke={colour} strokeWidth={r * 0.14} />
          <circle cx={x} cy={y} r={r / 2.4} fill={colour} />
        </g>
      )
    default: // sparkle: soft halo, four-point flare, bright core
      return (
        <g>
          {halo}
          <polygon points={points(x, y, r * 1.6, 4, 0.18)} fill={colour} fillOpacity="0.95" />
          <circle cx={x} cy={y} r={r * 0.4} fill="#fff" />
        </g>
      )
  }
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
