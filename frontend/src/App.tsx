import { useEffect, useState } from "react";
import { Moon, Scissors, Sun } from "lucide-react";
import Dashboard from "./pages/Dashboard";

const iconProps = { strokeWidth: 1.75, "aria-hidden": true } as const;

export default function App() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-surface text-ink">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-44 left-1/2 h-96 w-[48rem] -translate-x-1/2 rounded-full bg-accent/10 blur-3xl"
      />

      <header className="relative z-10 border-b border-line/80 bg-surface/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-control bg-accent text-accent-ink">
              <Scissors className="size-4.5" {...iconProps} />
            </span>
            <h1 className="text-base font-semibold tracking-tight sm:text-lg">Trims Automation</h1>
          </div>
          <button
            type="button"
            onClick={() => setDark((value) => !value)}
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            aria-pressed={dark}
            className="flex size-9 items-center justify-center rounded-control border border-line bg-surface-raised text-ink-muted hover:border-accent/40 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-95 motion-safe:transition motion-safe:duration-200"
          >
            {dark ? <Sun className="size-4" {...iconProps} /> : <Moon className="size-4" {...iconProps} />}
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8 sm:py-12">
        <Dashboard />
      </main>

      <footer className="relative z-10 border-t border-line/60">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-5 text-xs text-ink-muted sm:px-8">
          <span>Trims Automation</span>
          <span>Agent dashboard</span>
        </div>
      </footer>
    </div>
  );
}
