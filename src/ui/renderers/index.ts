import { placeholderRenderer } from "./placeholder.tsx";
import type { Renderer } from "./renderer.ts";

export type { Renderer, Viewport } from "./renderer.ts";
/** M5 adds the "cute" renderer here; nothing in content/ changes. */
export const renderers: Renderer[] = [placeholderRenderer];
