export type Role = "factory_plan" | "meeting" | "trims";

export interface SourceStatus {
  role: Role;
  source_kind: "upload" | "drive" | "onedrive" | null;
  location: string | null;
  last_synced: string | null;
  has_document: boolean;
  last_error: string | null;
}

export interface AgentSummary {
  documents_present: Role[];
  missing: Role[];
  highlights: string[];
  totals: Record<string, number>;
}
