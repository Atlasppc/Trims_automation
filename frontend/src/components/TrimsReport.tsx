import { useCallback, useEffect, useMemo, useState } from "react";
import { getTrimsDetail, getTrimsRows, getTrimsStatus } from "../lib/api";
import type { TrimRow } from "../lib/types";

const STATUS_STYLES: Record<string, string> = {
  R: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  SWR: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  NR: "bg-red-500/15 text-red-600 dark:text-red-400",
  NA: "bg-ink-muted/10 text-ink-muted",
  UNKNOWN: "bg-ink-muted/10 text-ink-muted",
};

const STATUS_LABELS: Record<string, string> = {
  R: "Achieved",
  SWR: "Partial",
  NR: "Not achieved",
  NA: "Not applicable",
  UNKNOWN: "Unknown",
};

const COLUMNS = [
  "Date",
  "Location",
  "Line",
  "Buyer",
  "Order",
  "Product",
  "Design",
  "Code",
  "Factory result",
  "Decision",
  "Follow up",
] as const;

function statusOf(row: TrimRow): string {
  const code = row.code;
  if (code === "R" || code === "SWR" || code === "NR" || code === "NA") {
    return code;
  }
  return "UNKNOWN";
}

function StatusCell({ row }: { row: TrimRow }) {
  const code = statusOf(row);
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLES[code]}`}>
      {STATUS_LABELS[code] ?? STATUS_LABELS.UNKNOWN}
    </span>
  );
}

function FollowUpCell({ row }: { row: TrimRow }) {
  const followUp = row.follow_up as { assignee?: string | null; question?: string | null } | undefined;
  if (!followUp) return <span className="text-ink-muted">None</span>;
  return (
    <span className="text-ink-muted">
      {followUp.assignee ? `${followUp.assignee}: ` : ""}
      {followUp.question ?? ""}
    </span>
  );
}

interface TrimsReportProps {
  refreshSignal: number;
}

export default function TrimsReport({ refreshSignal }: TrimsReportProps) {
  const [rows, setRows] = useState<TrimRow[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [mode, setMode] = useState("departments");
  const [location, setLocation] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<TrimRow | null>(null);

  const load = useCallback(
    async (nextMode: string, nextLocation: string | null) => {
      setLoading(true);
      setError(null);
      try {
        const response = await getTrimsRows(0, nextMode, nextLocation ?? undefined);
        setRows(response.rows);
        setLocations((current) => {
          const seen = new Set(current);
          for (const row of response.rows) {
            if (!seen.has(row.location)) {
              seen.add(row.location);
              return [...current, row.location];
            }
          }
          return current;
        });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Failed to load rows.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void load(mode, location);
  }, [mode, location, load, refreshSignal]);

  useEffect(() => {
    let active = true;
    getTrimsStatus()
      .then((status) => {
        if (active && !status.data_available) {
          setError("No report data yet. Upload the four Trims_IDE sources and refresh.");
        }
      })
      .catch(() => {
        if (active) setError("Status unavailable.");
      });
    return () => {
      active = false;
    };
  }, []);

  const allLocations = useMemo(() => ["All", ...locations], [locations]);

  const handleRowClick = (row: TrimRow) => {
    setDetail(null);
    void getTrimsDetail(row.id)
      .then((next) => setDetail(next))
      .catch(() => setDetail(null));
  };

  return (
    <article aria-labelledby="trims-report-heading" className="rounded-panel border border-line/60 bg-surface-sunken/60 p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="trims-report-heading" className="text-sm font-semibold tracking-tight">
            Trims Report
          </h3>
          <p className="mt-1 text-xs text-ink-muted">
            Compact table for the current week, grouped by location and line.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(["departments", "matrix", "pending"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-200 hover:border-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                mode === m
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-line bg-surface-raised text-ink-muted"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {allLocations.map((loc) => (
          <button
            key={loc}
            type="button"
            onClick={() => setLocation(loc === "All" ? null : loc)}
            className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-200 hover:border-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              location === (loc === "All" ? null : loc)
                ? "border-accent bg-accent/10 text-accent"
                : "border-line bg-surface-raised text-ink-muted"
            }`}
          >
            {loc}
          </button>
        ))}
      </div>

      {loading && <p className="mt-4 text-xs text-ink-muted">Loading rows…</p>}
      {error && !loading && <p role="alert" className="mt-4 text-xs text-red-600 dark:text-red-400">{error}</p>}
      {!loading && !error && rows.length === 0 && (
        <p className="mt-4 text-xs text-ink-muted">No rows for this filter.</p>
      )}

      {!loading && rows.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line">
                {COLUMNS.map((column) => (
                  <th
                    key={column}
                    scope="col"
                    className="px-2 py-2 font-medium text-ink-muted uppercase tracking-wide"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-line/60 align-top last:border-b-0 cursor-pointer"
                  onClick={() => handleRowClick(row)}
                >
                  <td className="px-2 py-2 text-ink-muted">{row.date}</td>
                  <td className="px-2 py-2">{row.location}</td>
                  <td className="px-2 py-2">{row.line}</td>
                  <td className="px-2 py-2">{row.buyer}</td>
                  <td className="px-2 py-2">{row.order}</td>
                  <td className="px-2 py-2">{row.product}</td>
                  <td className="px-2 py-2">{row.design}</td>
                  <td className="px-2 py-2">{row.code}</td>
                  <td className="px-2 py-2">
                    <StatusCell row={row} />
                  </td>
                  <td className="px-2 py-2">{row.decision ?? "—"}</td>
                  <td className="px-2 py-2">
                    <FollowUpCell row={row} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detail && (
        <details className="mt-4 rounded-control border border-line/60 bg-surface-raised px-4 py-3">
          <summary className="cursor-pointer text-xs font-medium">
            Details for row {detail.id}
          </summary>
          <pre className="mt-2 max-h-64 overflow-auto text-[11px] leading-relaxed text-ink-muted">
            {JSON.stringify(detail, null, 2)}
          </pre>
        </details>
      )}
    </article>
  );
}
