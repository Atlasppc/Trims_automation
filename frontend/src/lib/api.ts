import type {
  AgentSummary,
  Role,
  SourceStatus,
  TrimRow,
  TrimsRowsResponse,
  TrimsStatus,
} from "./types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, init);
  if (!response.ok) {
    const text = await response.text();
    let detail: unknown;
    try {
      detail = (JSON.parse(text) as { detail?: unknown }).detail;
    } catch {
      detail = undefined;
    }
    throw new Error(typeof detail === "string" ? detail : text);
  }
  return (await response.json()) as T;
}

export function uploadFile(role: Role, file: File): Promise<SourceStatus> {
  const body = new FormData();
  body.append("role", role);
  body.append("file", file);
  return request<SourceStatus>("/api/upload", { method: "POST", body });
}

export function setDriveLink(role: Role, link: string): Promise<SourceStatus> {
  return request<SourceStatus>("/api/sources/drive", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role, link }),
  });
}

export function setOneDriveLink(role: Role, link: string): Promise<SourceStatus> {
  return request<SourceStatus>("/api/sources/onedrive", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role, link }),
  });
}

export function getStatuses(): Promise<Record<Role, SourceStatus>> {
  return request<Record<Role, SourceStatus>>("/api/sources/status");
}

export function refreshSources(): Promise<Record<Role, SourceStatus>> {
  return request<Record<Role, SourceStatus>>("/api/sources/refresh", { method: "POST" });
}

export function getSummary(): Promise<AgentSummary> {
  return request<AgentSummary>("/api/agent/summary");
}

export async function refreshTrims(): Promise<{ job_id: string }> {
  return request<{ job_id: string }>("/api/trims/refresh", { method: "POST" });
}

export function getTrimsStatus(): Promise<TrimsStatus> {
  return request<TrimsStatus>("/api/trims/status");
}

export async function getTrimsSummary(week: number): Promise<Record<string, unknown>> {
  return request<Record<string, unknown>>(`/api/trims/summary?week=${week}`);
}

export async function getTrimsRows(
  week?: number,
  mode?: string,
  location?: string,
): Promise<TrimsRowsResponse> {
  const params = new URLSearchParams();
  if (week !== undefined) params.set("week", String(week));
  if (mode) params.set("mode", mode);
  if (location) params.set("location", location);
  const query = params.toString();
  return request<TrimsRowsResponse>(`/api/trims/rows${query ? `?${query}` : ""}`);
}

export async function getTrimsDetail(id: string, sheet?: string, source_row?: number): Promise<TrimRow> {
  const params = new URLSearchParams();
  if (sheet) params.set("sheet", sheet);
  if (source_row !== undefined) params.set("source_row", String(source_row));
  const query = params.toString();
  return request<TrimRow>(`/api/trims/detail/${encodeURIComponent(id)}${query ? `?${query}` : ""}`);
}

export async function exportTrims(): Promise<void> {
  const response = await fetch(`${API_URL}/api/trims/export`);
  if (!response.ok) {
    throw new Error(`export failed: ${response.status}`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "trims_result.zip";
  link.click();
  URL.revokeObjectURL(url);
}
