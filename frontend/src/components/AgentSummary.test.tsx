import { render, screen } from "@testing-library/react";
import AgentSummary from "./AgentSummary";

test("lists missing roles", () => {
  render(<AgentSummary loading={false} onRefresh={() => {}}
    summary={{ documents_present: ["meeting"], missing: ["bom", "master"], highlights: [], totals: {} }} />);
  expect(screen.getByText(/bom/)).toBeInTheDocument();
  expect(screen.getByText(/master/)).toBeInTheDocument();
});

test("shows empty state without summary", () => {
  render(<AgentSummary loading={false} onRefresh={() => {}} summary={null} />);
  expect(screen.getByText(/no summary yet/i)).toBeInTheDocument();
});
