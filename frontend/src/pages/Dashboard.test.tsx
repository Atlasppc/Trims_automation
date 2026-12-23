import { render, screen } from "@testing-library/react";
import Dashboard from "./Dashboard";

test("fetches the agent summary on mount", async () => {
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/api/sources/status")) {
      return Promise.resolve({ ok: true, json: async () => ({}) });
    }
    if (url.endsWith("/api/agent/summary")) {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          documents_present: ["factory_plan"],
          missing: ["meeting", "trims"],
          highlights: ["factory_plan: 2 rows parsed"],
          totals: {},
        }),
      });
    }
    return Promise.resolve({ ok: false, text: async () => "not found" });
  });
  vi.stubGlobal("fetch", fetchMock);
  render(<Dashboard />);
  expect(await screen.findByText("factory_plan: 2 rows parsed")).toBeInTheDocument();
});
