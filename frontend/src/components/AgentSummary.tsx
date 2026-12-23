import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { CheckCircle2, CircleDashed, RefreshCw, Sparkles } from "lucide-react";
import type { AgentSummary as AgentSummaryData } from "../lib/types";

gsap.registerPlugin(useGSAP);

interface AgentSummaryProps {
  summary: AgentSummaryData | null;
  loading: boolean;
  onRefresh: () => void;
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion() || typeof requestAnimationFrame !== "function") {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      setValue(Math.round(target * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}

function TotalStat({ label, value }: { label: string; value: number }) {
  const display = useCountUp(value);
  return (
    <div className="rounded-control border border-line/60 bg-surface-sunken/60 px-3 py-2.5 transition-colors duration-200 hover:border-line">
      <dt className="truncate text-[11px] font-medium tracking-wide text-ink-muted uppercase">
        {label.replaceAll("_", " ")}
      </dt>
      <dd className="mt-1 text-lg font-semibold tracking-tight tabular-nums">{display}</dd>
    </div>
  );
}

export default function AgentSummary({ summary, loading, onRefresh }: AgentSummaryProps) {
  const panelRef = useRef<HTMLElement>(null);
  const highlightsRef = useRef<HTMLUListElement>(null);

  useGSAP(
    () => {
      const items = highlightsRef.current?.querySelectorAll("li");
      if (!items || items.length === 0 || prefersReducedMotion()) return;
      gsap.fromTo(
        items,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, stagger: 0.06, ease: "power2.out" },
      );
    },
    { dependencies: [summary], scope: panelRef },
  );

  const totals = summary ? Object.entries(summary.totals) : [];
  const emptySummary =
    summary !== null &&
    summary.documents_present.length === 0 &&
    summary.missing.length === 0 &&
    totals.length === 0 &&
    summary.highlights.length === 0;

  return (
    <article
      ref={panelRef}
      aria-labelledby="summary-heading"
      className="relative rounded-panel border border-transparent bg-surface-sunken/60 p-1.5 ring-1 ring-line/60 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset,0_20px_40px_-28px_rgba(0,0,0,0.6),0_2px_8px_-4px_rgba(0,0,0,0.35)] transition-[box-shadow,background-color] duration-300 hover:bg-surface-sunken/80 hover:shadow-[0_1px_0_0_rgba(255,255,255,0.05)_inset,0_28px_56px_-28px_rgba(0,0,0,0.7),0_4px_12px_-4px_rgba(0,0,0,0.4)] hover:ring-line"
    >
      <div className="rounded-card border border-line/60 bg-surface-raised">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-control bg-accent/10 text-accent ring-1 ring-accent/15">
              <Sparkles aria-hidden className="size-4" strokeWidth={1.75} />
            </span>
            <h3 id="summary-heading" className="text-sm font-semibold tracking-tight">
              Agent Summary
            </h3>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-raised px-3 py-1.5 text-xs font-medium text-ink-muted transition duration-200 hover:border-accent/40 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-95 disabled:opacity-60"
          >
            <RefreshCw
              aria-hidden
              className={`size-3.5 ${loading ? "motion-safe:animate-spin" : ""}`}
              strokeWidth={1.75}
            />
            Refresh
          </button>
        </header>

        <div className="px-4 py-4 sm:px-5">
          {summary ? (
            <div className="flex flex-col gap-4">
              {(summary.documents_present.length > 0 || summary.missing.length > 0) && (
                <ul aria-label="Document roles" className="flex flex-wrap items-center gap-1.5">
                  {summary.documents_present.map((role) => (
                    <li
                      key={role}
                      className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent"
                    >
                      <CheckCircle2 aria-hidden className="size-3" strokeWidth={1.75} />
                      {role}
                    </li>
                  ))}
                  {summary.missing.map((role) => (
                    <li
                      key={role}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-sunken/70 px-2.5 py-1 text-[11px] font-medium text-ink-muted"
                    >
                      <CircleDashed aria-hidden className="size-3" strokeWidth={1.75} />
                      {role}
                    </li>
                  ))}
                </ul>
              )}

              {totals.length > 0 && (
                <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {totals.map(([label, value]) => (
                    <TotalStat key={label} label={label} value={value} />
                  ))}
                </dl>
              )}

              {summary.highlights.length > 0 && (
                <ul
                  ref={highlightsRef}
                  aria-label="Highlights"
                  className="flex max-h-44 flex-col gap-1.5 overflow-y-auto overscroll-contain pr-1"
                >
                  {summary.highlights.map((highlight) => (
                    <li
                      key={highlight}
                      className="flex items-start gap-2 rounded-control border border-line/50 bg-surface-sunken/50 px-3 py-2 text-xs leading-relaxed text-ink-muted"
                    >
                      <CheckCircle2
                        aria-hidden
                        className="mt-0.5 size-3.5 shrink-0 text-accent"
                        strokeWidth={1.75}
                      />
                      <span>{highlight}</span>
                    </li>
                  ))}
                </ul>
              )}

              {emptySummary && (
                <p className="text-xs leading-relaxed text-ink-muted">
                  Nothing to report yet. The agent will fill this in once sources are connected.
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-card border border-dashed border-line bg-surface-sunken/60 px-6 py-10 text-center">
              <p className="mx-auto max-w-md text-sm leading-relaxed text-ink-muted">
                No summary yet. Connect your factory plan, meeting file and trims file to see
                totals and highlights here.
              </p>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
