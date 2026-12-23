import { render, screen } from "@testing-library/react";
import AgentSummary from "./AgentSummary";

test("lists missing roles", () => {
  render(<AgentSummary loading={false} onRefresh={() => {}}
    summary={{ documents_present: ["trims"], missing: ["factory_plan", "meeting"], highlights: [], totals: {} }} />);
  expect(screen.getByText(/factory_plan/)).toBeInTheDocument();
  expect(screen.getByText(/meeting/)).toBeInTheDocument();
});

test("shows empty state without summary", () => {
  render(<AgentSummary loading={false} onRefresh={() => {}} summary={null} />);
  expect(screen.getByText(/no summary yet/i)).toBeInTheDocument();
});
