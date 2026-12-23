import { useState, type FormEvent } from "react";
import { FolderOpen, LoaderCircle, ArrowUpRight } from "lucide-react";
import { setOneDriveLink } from "../../lib/api";
import type { Role, SourceStatus } from "../../lib/types";

interface OneDriveTabProps {
  role: Role;
  onStatus: (status: SourceStatus) => void;
}

export default function OneDriveTab({ role, onStatus }: OneDriveTabProps) {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputId = `onedrive-link-${role}`;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = link.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      onStatus(await setOneDriveLink(role, trimmed));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not connect the OneDrive link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2" noValidate>
      <label htmlFor={inputId} className="text-[11px] font-medium tracking-wide text-ink-muted">
        OneDrive link
      </label>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <FolderOpen
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-muted"
            strokeWidth={1.75}
          />
          <input
            id={inputId}
            type="url"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            placeholder="OneDrive folder link…"
            className="w-full rounded-control border border-line bg-surface-sunken/60 py-2 pr-3 pl-9 text-sm text-ink transition-colors duration-200 placeholder:text-ink-muted/70 hover:border-ink-muted/40 focus:border-accent focus:ring-2 focus:ring-accent/25 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={busy || !link.trim()}
          className="inline-flex items-center gap-1.5 rounded-control bg-accent px-3.5 py-2 text-xs font-semibold text-accent-ink transition duration-200 hover:bg-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
        >
          {busy ? (
            <LoaderCircle aria-hidden className="size-3.5 animate-spin" strokeWidth={2} />
          ) : (
            <ArrowUpRight aria-hidden className="size-3.5" strokeWidth={2} />
          )}
          Fetch
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </form>
  );
}
