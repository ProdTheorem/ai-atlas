// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it } from "vitest";

afterEach(cleanup);
import { concepts, scenes } from "../src/core/content.ts";
import { simulate } from "../src/core/scene.ts";
import { App } from "../src/ui/App.tsx";

const scene = scenes.get("swarm-vs-single")!;
const seeds = [1, 2, 3, 4, 5, 6, 7, 8];

it("both lanes do the same task (same seed): same work in the single lane for any knobs", () => {
  const a = simulate(scene, 3, { agents: 2, coupling: 0 }).single;
  const b = simulate(scene, 3, { agents: 5, coupling: 10 }).single;
  expect(a).toEqual(b);
});

it("independent work: the swarm is faster (success case)", () => {
  for (const s of seeds) {
    const t = simulate(scene, s, { agents: 3, coupling: 0 });
    expect(t.swarm.metrics.ticks).toBeLessThan(t.single.metrics.ticks);
  }
});

it("failure case: at max coupling the swarm is slower and costlier", () => {
  for (const s of seeds) {
    const t = simulate(scene, s, { agents: 3, coupling: 10 });
    expect(t.swarm.metrics.ticks).toBeGreaterThan(t.single.metrics.ticks);
    expect(t.swarm.metrics.cost).toBeGreaterThan(t.single.metrics.cost);
  }
});

it("DoD: dated source, link, assumptions, caption on every event", () => {
  const c = concepts.get("swarm-vs-single")!;
  expect(c.sources.length).toBeGreaterThan(0);
  expect(c.links.length).toBeGreaterThan(0);
  expect(scene.assumptions.length).toBeGreaterThan(0);
  for (const tl of Object.values(simulate(scene, 5, { coupling: 6 }))) {
    for (const e of tl.events) expect(e.caption).toBeTruthy();
  }
});

it("concept page shows lanes, plays in sync and ends in a results strip with the failure case", () => {
  window.matchMedia = ((q: string) => ({ matches: q.includes("reduce"), media: q })) as typeof window.matchMedia;
  render(
    <MemoryRouter initialEntries={["/c/swarm-vs-single"]}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  );
  expect(screen.getByTestId("lane-single")).toBeTruthy();
  expect(screen.getByTestId("lane-swarm")).toBeTruthy();
  expect(screen.getAllByText(/Toy model/).length).toBeTruthy();
  expect(screen.getByTestId("results").textContent).toContain("Results appear when playback ends");
  fireEvent.click(screen.getByRole("button", { name: "Show the failure case" }));
  fireEvent.click(screen.getByRole("button", { name: "Step forward" }));
  expect(screen.getByTestId("caption-single").textContent).toMatch(/agent-1/);
  expect(screen.getByTestId("caption-swarm").textContent).toMatch(/joins/);
  for (let i = 0; i < 80 && !(screen.getByRole("button", { name: "Step forward" }) as HTMLButtonElement).disabled; i++) {
    fireEvent.click(screen.getByRole("button", { name: "Step forward" }));
  }
  expect(screen.getByTestId("results").textContent).toMatch(/does not pay off/);
});
