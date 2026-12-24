import { useCallback, useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import AgentSummaryPanel from "../components/AgentSummary";
import TrimsReport from "../components/TrimsReport";
import SourceCard from "../components/SourceCard";
import { getStatuses, getSummary, refreshSources } from "../lib/api";
import type { AgentSummary as AgentSummaryData, Role, SourceStatus } from "../lib/types";

const SOURCES: { role: Role; title: string }[] = [
  { role: "meeting", title: "Meeting File" },
  { role: "bom", title: "BOM" },
  { role: "master", title: "Master" },
  { role: "plan", title: "Factory Plan" },
];

function errorMessage(cause: unknown) {
  return cause instanceof Error && cause.message
    ? cause.message
    : "Something went wrong. Try again.";
}

export default function Dashboard() {
  const [statuses, setStatuses] = useState<Partial<Record<Role, SourceStatus>>>({});
  const [summary, setSummary] = useState<AgentSummaryData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trimsRefreshSignal, setTrimsRefreshSignal] = useState(0);

  const loadSummary = useCallback(async () => {
    try {
      setSummary(await getSummary());
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }, []);

  useEffect(() => {
    let active = true;
    getStatuses()
      .then((next) => {
        if (active) setStatuses(next);
      })
      .catch((cause: unknown) => {
        if (active) setError(errorMessage(cause));
      });
    void loadSummary();
    return () => {
      active = false;
    };
  }, [loadSummary]);

  const refreshAll = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      setStatuses(await refreshSources());
      await loadSummary();
      setTrimsRefreshSignal((current) => current + 1);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }, [loadSummary]);

  const handleStatus = useCallback(
    async (status: SourceStatus) => {
      setStatuses((current) => ({ ...current, [status.role]: status }));
      setLoading(true);
      try {
        await loadSummary();
      } finally {
        setLoading(false);
      }
    },
    [loadSummary],
  );

  const connected = SOURCES.filter(({ role }) => statuses[role]?.has_document).length;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-medium tracking-[0.18em] text-ink-muted uppercase">
            <Sparkles aria-hidden className="size-3.5 text-accent" strokeWidth={1.75} />
            Dashboard
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Documents in, agent out.
          </h2>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-raised px-3 py-1.5 text-xs text-ink-muted">
          <span
            aria-hidden
            className={`size-1.5 rounded-full ${connected > 0 ? "bg-accent" : "bg-ink-muted/60"}`}
          />
          {connected} of {SOURCES.length} sources connected
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start justify-between gap-3 rounded-card border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs leading-relaxed text-red-600 motion-safe:animate-rise dark:text-red-400"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="flex size-5 shrink-0 items-center justify-center rounded-full text-red-600 transition-colors duration-200 hover:bg-red-500/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 dark:text-red-400"
          >
            <X aria-hidden className="size-3.5" strokeWidth={2} />
          </button>
        </div>
      )}

      <section aria-labelledby="sources-heading" className="mt-8">
        <h3 id="sources-heading" className="sr-only">
          Sources
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SOURCES.map(({ role, title }, index) => (
            <div
              key={role}
              className="motion-safe:animate-rise"
              style={{ animationDelay: `${index * 70}ms` }}
            >
              <SourceCard role={role} title={title} status={statuses[role]} onStatus={handleStatus} />
            </div>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="summary-heading"
        className="mt-6 motion-safe:animate-rise"
        style={{ animationDelay: "210ms" }}
      >
        <AgentSummaryPanel
          summary={summary}
          loading={loading}
          onRefresh={() => void refreshAll()}
        />
      </section>

      <section
        aria-labelledby="trims-report-heading"
        className="mt-6 motion-safe:animate-rise"
        style={{ animationDelay: "280ms" }}
      >
        <TrimsReport refreshSignal={trimsRefreshSignal} />
      </section>
    </>
  );
}
