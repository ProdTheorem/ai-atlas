// Helpers for walking the concept page stepper (#57) in tests.
import { fireEvent, screen } from '@testing-library/react'

/** Is the element on screen, i.e. not inside a hidden step? */
export const shown = (el: Element) => el.closest('[hidden]') === null
/** Press Continue (or "Skip prediction"). */
export const next = () => fireEvent.click(screen.getByTestId('continue'))
/** Hook → Predict → Watch, skipping the prediction. */
export const toWatch = () => (next(), next())
/** Step the run to its end. */
export const finishRun = () => {
  const step = () => screen.getByRole('button', { name: 'Step forward' }) as HTMLButtonElement
  for (let i = 0; i < 400 && !step().disabled; i++) fireEvent.click(step())
}
/** Hook → … → Result, with the run finished. */
export const toResult = () => (toWatch(), finishRun(), next())
/** From anywhere, Continue until the end screen. */
export const toEnd = () => {
  for (let i = 0; i < 10 && screen.queryByTestId('continue'); i++) {
    if ((screen.getByTestId('continue') as HTMLButtonElement).disabled) finishRun()
    next()
  }
}
