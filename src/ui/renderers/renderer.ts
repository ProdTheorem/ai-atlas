// The only way the UI draws a scene (FR-8.2). Lessons never import this; they only emit Timelines.
import type { ReactNode } from "react";
import type { SceneState } from "../../core/state.ts";

export type Viewport = { width: number; height: number };

export interface Renderer {
  id: string;
  name: string;
  draw(state: SceneState, viewport: Viewport): ReactNode;
}
