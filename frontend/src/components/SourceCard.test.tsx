import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SourceCard from "./SourceCard";

test("switching tabs shows the drive input", async () => {
  render(<SourceCard role="meeting" title="Meeting File" onStatus={() => {}} />);
  fireEvent.click(screen.getByRole("tab", { name: /^drive$/i }));
  expect(await screen.findByPlaceholderText(/drive link/i)).toBeInTheDocument();
});

test("drive link submits and reports status", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true,
    json: async () => ({ role: "trims", source_kind: "drive", location: "x",
      last_synced: "2026-01-01T00:00:00Z", has_document: true, last_error: null }) }));
  const onStatus = vi.fn();
  render(<SourceCard role="meeting" title="Meeting File" onStatus={onStatus} />);
  fireEvent.click(screen.getByRole("tab", { name: /^drive$/i }));
  fireEvent.change(screen.getByPlaceholderText(/drive link/i),
    { target: { value: "https://drive.google.com/file/d/abc123/view" } });
  fireEvent.click(screen.getByRole("button", { name: /fetch/i }));
  await waitFor(() => expect(onStatus).toHaveBeenCalled());
});
