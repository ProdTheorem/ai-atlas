// Predict reveal (issue #109): the answer happens on screen, no text quips.
// Bars grow one after another (winner last), numbers count up, the pick's outline
// slides to the right row when the guess was wrong, or a small check pulses once when right.
import { useEffect, useState, type CSSProperties } from 'react'
import { prefersReducedMotion } from './motion.ts'

export type RevealRow = { id: string; label: string; value?: number }

/** Bar grow time and stagger, in ms; the pick moves once every bar has settled. */
export const BAR_MS = 260
export const STAGGER_MS = 140

/** Order the bars grow in: everyone else first, the winner last. */
export function growOrder(rows: RevealRow[], winner: string) {
  const bars = rows.filter((r) => r.value !== undefined)
  return [...bars.filter((r) => r.id !== winner), ...bars.filter((r) => r.id === winner)].map(
    (r) => r.id,
  )
}

/** A number that counts up from 0 to `value`, starting after `delay` ms. Reduced motion: at once. */
export function CountUp({ value, delay = 0 }: { value: number; delay?: number }) {
  const instant = prefersReducedMotion() || typeof requestAnimationFrame !== 'function'
  const [shown, setShown] = useState(instant ? value : 0)
  useEffect(() => {
    if (instant) return setShown(value)
    let raf = 0
    const start = performance.now() + delay
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / BAR_MS))
      setShown(value * (1 - (1 - t) ** 3)) // ease-out cubic
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, delay, instant])
  const digits = Number.isInteger(value) ? 0 : 1
  return (
    <>
      <span aria-hidden="true">{shown.toFixed(digits)}</span>
      <span className="sr-only">{value.toFixed(digits)}</span>
    </>
  )
}

export function Reveal({
  rows,
  winner,
  guess,
  metricName,
  summary,
}: {
  rows: RevealRow[]
  winner: string
  guess: string | null
  metricName: string
  /** Plain sentence for screen readers: what was picked and what happened. */
  summary?: string
}) {
  const order = growOrder(rows, winner)
  const max = Math.max(1, ...rows.map((r) => r.value ?? 0))
  const settled = order.length * STAGGER_MS + BAR_MS
  const at = (id: string | null) => rows.findIndex((r) => r.id === id)
  const outcome = guess === null ? undefined : guess === winner ? 'right' : 'wrong'
  return (
    <div
      className={`reveal ${outcome ?? ''}`}
      data-testid="prediction-row"
      data-outcome={outcome}
      style={
        {
          '--from': at(guess),
          '--to': at(winner),
          '--rows': rows.length,
          '--settled': `${settled}ms`,
        } as CSSProperties
      }
    >
      <p className="reveal-metric">{metricName}</p>
      {rows.map((r) => {
        const i = order.indexOf(r.id)
        const delay = i * STAGGER_MS
        return (
          <div
            key={r.id}
            className="reveal-row"
            data-testid={`reveal-${r.id}`}
            data-winner={r.id === winner || undefined}
          >
            <span className="reveal-label">
              {r.label}
              {outcome === 'right' && r.id === guess && (
                <span className="reveal-check" data-testid="reveal-check" aria-hidden="true">
                  ✓
                </span>
              )}
            </span>
            {r.value !== undefined && (
              <>
                <span className="reveal-track">
                  <span
                    className="reveal-bar"
                    style={{ '--w': r.value / max, animationDelay: `${delay}ms` } as CSSProperties}
                  />
                </span>
                <span className="reveal-num">
                  <CountUp value={r.value} delay={delay} />
                </span>
              </>
            )}
          </div>
        )
      })}
      {outcome && <span className="reveal-pick" data-testid="reveal-pick" aria-hidden="true" />}
      {summary && <p className="sr-only">{summary}</p>}
    </div>
  )
}
