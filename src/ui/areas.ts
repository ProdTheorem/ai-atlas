// Colour and label per learning area. Keyed by the schema's category enum, so TypeScript flags a missing colour.
import type { Category } from "../core/schema.ts";

export const AREA_COLOURS: Record<Category, string> = {
  foundations: "#cbd5e1",
  specification: "#f0abfc",
  context: "#67e8f9",
  tooling: "#fbbf24",
  orchestration: "#a78bfa",
  evaluation: "#4ade80",
  safety: "#f87171",
  models: "#60a5fa",
  operations: "#fb923c",
  workflow: "#2dd4bf",
};

export const areaLabel = (c: Category) => c[0].toUpperCase() + c.slice(1);
