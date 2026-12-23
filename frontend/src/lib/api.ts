import type { AgentSummary, Role, SourceStatus } from "./types";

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
