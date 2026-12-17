// The Gate primitive: a checkpoint that passes or fails a piece of work. Shared by lessons; pure, no React.
import type { SimEvent } from './scene.ts'

export function gate(
  t: number,
  name: string,
  pass: boolean,
  caption: string,
  metrics?: SimEvent['metrics'],
  actor = 'gate',
): SimEvent {
  return { t, kind: pass ? 'gate-pass' : 'gate-fail', actor, target: name, caption, metrics }
}
