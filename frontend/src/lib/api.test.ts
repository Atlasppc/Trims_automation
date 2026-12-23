import { uploadFile, getSummary } from "./api";

const status = { role: "trims", source_kind: "upload", location: "t.csv",
  last_synced: null, has_document: true, last_error: null };

test("uploadFile posts multipart with role", async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => status });
  vi.stubGlobal("fetch", fetchMock);
  const file = new File(["a,b"], "t.csv", { type: "text/csv" });
  const result = await uploadFile("trims", file);
  const [url, init] = fetchMock.mock.calls[0];
  expect(String(url)).toContain("/api/upload");
  expect(init.method).toBe("POST");
  expect((init.body as FormData).get("role")).toBe("trims");
  expect(result.has_document).toBe(true);
});

test("getSummary parses json", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true,
    json: async () => ({ documents_present: [], missing: ["trims"], highlights: [], totals: {} }) }));
  const summary = await getSummary();
  expect(summary.missing).toEqual(["trims"]);
});
