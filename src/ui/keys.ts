/** What a key press means on a lesson page (issue #111), or null when it means nothing here. */
export type LessonKey = 'forward' | 'back' | 'next-lesson'

type KeyLike = Pick<
  KeyboardEvent,
  'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'defaultPrevented'
> & {
  target: EventTarget | null
}

/** Typing places (and sliders, radios) keep their own arrow and letter keys. */
const typing = (t: EventTarget | null) =>
  t instanceof Element &&
  !!t.closest('input, select, textarea, [contenteditable], [role="slider"], [role="radio"]')

export function lessonKey(e: KeyLike): LessonKey | null {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || typing(e.target)) return null
  if (e.key === 'ArrowRight') return 'forward'
  if (e.key === 'ArrowLeft') return 'back'
  if (e.key === 'n' || e.key === 'N') return 'next-lesson'
  return null
}
