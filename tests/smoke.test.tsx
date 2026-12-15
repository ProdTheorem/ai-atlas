// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { concepts } from "../src/core/content.ts";
import { App } from "../src/ui/App.tsx";

it("renders the placeholder concept at /c/<id>", () => {
  render(
    <MemoryRouter initialEntries={["/c/swarm-vs-single"]}>
      <App concepts={concepts} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Swarm vs single agent");
  expect(document.body.textContent).toContain("Many agents finish faster only when the work splits cleanly.");
  expect(screen.getByText(/Placeholder lesson/)).toBeTruthy();
});
