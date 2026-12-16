import { placeholderRenderer } from "./placeholder.tsx";
import { proRenderer } from "./pro.tsx";
import type { Renderer } from "./renderer.ts";

export type { Renderer, Viewport } from "./renderer.ts";
/** First entry is the default. Adding a renderer never touches content/ (AC-9). */
export const renderers: Renderer[] = [proRenderer, placeholderRenderer];
