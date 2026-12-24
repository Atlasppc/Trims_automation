export type Role = "meeting" | "bom" | "master" | "plan";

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

export interface TrimRow {
  id: string;
  sheet: string;
  source_row: number;
  line: string;
  location: string;
  date: string;
  buyer: string;
  order: string;
  product: string;
  design: string;
  code: string;
  plan_qty: number | null;
  target: number | null;
  source_qty: number | null;
  week: number;
  warnings: string[];
  factory_result?: string;
  decision?: string;
  follow_up?: { assignee?: string | null; question?: string | null };
  [key: string]: unknown;
}

export interface TrimSummaryEntry {
  week: number;
  entries: number;
  factory: Record<string, number>;
  decision: Record<string, number>;
  by_stage: Record<string, Record<string, number>>;
  reported_gap_entries: number;
  commit_after_plan: number;
  overdue_entries: number;
  exceptions: number;
}

export interface TrimsData {
  as_of: string;
  start: string;
  end: string;
  locations: string[];
  weeks: { week: number; monday: string; entries: number }[];
  rows: TrimRow[];
  alternate_plans: unknown[];
  summary: TrimSummaryEntry[];
  unmatched_checks: unknown[];
}

export interface TrimsStatus {
  version: string[] | null;
  as_of: string | null;
  data_available: boolean;
  error: string | null;
}

export interface TrimsRowsResponse {
  mode: string;
  week: number;
  location: string | null;
  rows: TrimRow[];
}
