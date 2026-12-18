// The only way the UI draws a scene (FR-8.2). Lessons never import this; they only emit Timelines.
import type { ReactNode } from 'react'
import type { SceneState } from '../../core/state.ts'

export type Viewport = { width: number; height: number }

export interface Renderer {
  id: string
  name: string
  draw(state: SceneState, viewport: Viewport): ReactNode
}

/** Accessible name for a scene: the caption plus every actor's status, so the picture is not caption-only. */
export function sceneLabel(state: SceneState): string {
  const who = state.actors.map((a) => `${a.id.replace(/-/g, ' ')}: ${a.status}`).join('; ')
  return who ? `${state.caption} Status: ${who}.` : state.caption
}
