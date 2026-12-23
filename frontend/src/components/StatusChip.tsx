import type { SourceStatus } from "../lib/types";

const STATES = {
  connected: {
    label: "Connected",
    chip: "border-accent/30 bg-accent/10 text-accent",
    dot: "bg-accent",
  },
  stale: {
    label: "Stale",
    chip: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
    dot: "bg-amber-500",
  },
  empty: {
    label: "Empty",
    chip: "border-line bg-surface-sunken/60 text-ink-muted",
    dot: "bg-ink-muted/60",
  },
} as const;

export default function StatusChip({ status }: { status?: SourceStatus }) {
  const state = status?.last_error ? "stale" : status?.has_document ? "connected" : "empty";
  const { label, chip, dot } = STATES[state];

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${chip}`}
    >
      <span aria-hidden className={`size-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}
