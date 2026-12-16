// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it } from "vitest";

afterEach(cleanup);
import { concepts, scenes } from "../src/core/content.ts";
import { App } from "../src/ui/App.tsx";

it("renders the placeholder concept at /c/<id>", () => {
  render(
    <MemoryRouter initialEntries={["/c/swarm-vs-single"]}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Swarm vs single agent");
  expect(document.body.textContent).toContain("Many agents finish faster only when the work splits cleanly.");
  expect(screen.getByText(/What just happened/)).toBeTruthy();
});

it("playground plays a scene in step mode when reduced motion is on", async () => {
  window.matchMedia = ((q: string) => ({ matches: q.includes("reduce"), media: q })) as typeof window.matchMedia;
  render(
    <MemoryRouter initialEntries={["/playground"]}>
      <App concepts={concepts} scenes={scenes} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy(); // paused, not autoplaying
  fireEvent.change(screen.getByLabelText(/^Scene/), { target: { value: "swarm-vs-single" } }); // do not depend on scene order
  expect(screen.getByTestId("caption").textContent).toMatch(/Ready/);
  fireEvent.click(screen.getByRole("button", { name: "Step forward" }));
  expect(screen.getByTestId("caption").textContent).toMatch(/^agent-1 starts/);
  expect(screen.getByTestId("event-log").children.length).toBeGreaterThan(1);
});
