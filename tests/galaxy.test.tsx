// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it } from "vitest";
import { concepts, scenes } from "../src/core/content.ts";
import { buildGalaxy } from "../src/core/galaxy.ts";
import { buildGraph } from "../src/core/graph.ts";
import { CATEGORIES } from "../src/core/schema.ts";
import { App } from "../src/ui/App.tsx";
import { AREA_COLOURS } from "../src/ui/areas.ts";

afterEach(cleanup);
beforeEach(() => { window.matchMedia = ((q: string) => ({ matches: q.includes("reduce"), media: q })) as typeof window.matchMedia; }); // reduced motion: zoom jumps, no tween
const home = () => render(<MemoryRouter><App concepts={concepts} scenes={scenes} /></MemoryRouter>);

it("zoomed out, every schema area renders as a galaxy and concepts are hidden", () => {
  home();
  expect(screen.getByTestId("graph").getAttribute("data-zoom")).toBe("areas");
  for (const c of CATEGORIES) expect(screen.getByTestId(`area-${c}`)).toBeTruthy();
  expect(screen.queryAllByTestId(/^node-/)).toHaveLength(0);
});

it("areas without concepts are marked unexplored, the rest explored", () => {
  home();
  const used = new Set([...concepts.values()].map((c) => c.category));
  expect(CATEGORIES.some((c) => !used.has(c))).toBe(true);
  for (const c of CATEGORIES) {
    expect(screen.getByTestId(`area-${c}`).getAttribute("data-state")).toBe(used.has(c) ? "explored" : "unexplored");
  }
});

it("the legend matches the category list in order, with a colour for each", () => {
  home();
  const items = [...screen.getByTestId("legend").querySelectorAll("button")].map((b) => b.dataset.testid);
  expect(items).toEqual(CATEGORIES.map((c) => `legend-${c}`));
  expect(Object.keys(AREA_COLOURS).sort()).toEqual([...CATEGORIES].sort());
  expect(new Set(Object.values(AREA_COLOURS)).size).toBe(CATEGORIES.length);
});

it("clicking or pressing Enter on an area zooms in to show concepts; Escape zooms back out", () => {
  home();
  fireEvent.keyDown(screen.getByTestId("area-orchestration"), { key: "Enter" });
  expect(screen.getByTestId("graph").getAttribute("data-zoom")).toBe("detail");
  expect(screen.getByTestId("node-swarm-vs-single")).toBeTruthy();
  fireEvent.keyDown(screen.getByTestId("graph"), { key: "Escape" });
  expect(screen.getByTestId("graph").getAttribute("data-zoom")).toBe("areas");
});

it("galaxy layout is deterministic and keeps each concept inside its area", () => {
  const g = buildGalaxy(concepts, buildGraph(concepts));
  expect(buildGalaxy(concepts, buildGraph(concepts))).toEqual(g);
  for (const a of g.areas) for (const id of a.ids) {
    const p = g.pos.get(id)!;
    expect(Math.hypot(p.x - a.x, p.y - a.y)).toBeLessThan(a.r);
  }
});
