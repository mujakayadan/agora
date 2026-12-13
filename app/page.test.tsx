import { render, screen } from "@testing-library/react";
import Home from "./page";

vi.mock("@/lib/ledger", () => ({
  read: async () => ({ events: [], requests: [] }),
  org: () => "test",
}));

it("shows the workspace", async () => {
  render(await Home({ searchParams: Promise.resolve({}) }));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Specialist searches");
});
