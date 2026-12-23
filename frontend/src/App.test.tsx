import { render, screen } from "@testing-library/react";
import App from "./App";

test("renders dashboard heading", () => {
  render(<App />);
  expect(screen.getByRole("heading", { name: /trims automation/i })).toBeInTheDocument();
});
