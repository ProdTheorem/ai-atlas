export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A point in viewport pixels, e.g. the centre of the star that was clicked. */
export type Origin = { x: number; y: number }

/** Centre of an element's box, in viewport pixels. */
export const centreOf = (el: Element): Origin => {
  const b = el.getBoundingClientRect()
  return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }
}

/**
 * How a lesson opens: grow out of the star it came from, fade only (reduced motion),
 * or nothing (direct URL, keyboard links without a star).
 */
export function entrance(from: Origin | undefined, reduced = prefersReducedMotion()) {
  if (!from) return undefined
  return reduced ? 'fade-in' : 'zoom-in'
}
