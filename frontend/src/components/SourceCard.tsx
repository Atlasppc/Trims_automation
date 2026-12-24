import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Cloud, CloudUpload, FileText, MessageSquare, Package, Upload } from "lucide-react";
import type { Role, SourceStatus } from "../lib/types";
import StatusChip from "./StatusChip";
import UploadTab from "./tabs/UploadTab";
import DriveTab from "./tabs/DriveTab";
import OneDriveTab from "./tabs/OneDriveTab";

gsap.registerPlugin(useGSAP);

type TabId = "upload" | "drive" | "onedrive";

const TABS: { id: TabId; label: string; Icon: typeof Upload }[] = [
  { id: "upload", label: "Upload", Icon: Upload },
  { id: "drive", label: "Drive", Icon: Cloud },
  { id: "onedrive", label: "OneDrive", Icon: CloudUpload },
];

const ROLE_ICONS = {
  meeting: MessageSquare,
  bom: Package,
  master: FileText,
  plan: FileText,
} as const;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

interface SourceCardProps {
  role: Role;
  title: string;
  status?: SourceStatus;
  onStatus: (status: SourceStatus) => void;
}

export default function SourceCard({ role, title, status, onStatus }: SourceCardProps) {
  const [activeTab, setActiveTab] = useState<TabId>("upload");
  const cardRef = useRef<HTMLElement>(null);
  const underlineRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});
  const RoleIcon = ROLE_ICONS[role];

  useGSAP(
    () => {
      const tab = tabRefs.current[activeTab];
      const underline = underlineRef.current;
      if (!tab || !underline) return;
      gsap.killTweensOf(underline);
      if (prefersReducedMotion()) {
        gsap.set(underline, { x: tab.offsetLeft, width: tab.offsetWidth });
      } else {
        gsap.to(underline, {
          x: tab.offsetLeft,
          width: tab.offsetWidth,
          duration: 0.3,
          ease: "power3.out",
        });
      }
    },
    { dependencies: [activeTab], scope: cardRef },
  );

  useGSAP(
    () => {
      const panel = panelRef.current;
      if (!panel || prefersReducedMotion()) return;
      gsap.killTweensOf(panel);
      gsap.fromTo(
        panel,
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.25, ease: "power2.out" },
      );
    },
    { dependencies: [activeTab], scope: cardRef },
  );

  return (
    <article
      ref={cardRef}
      className="group relative rounded-panel border border-transparent bg-surface-sunken/60 p-1.5 ring-1 ring-line/60 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset,0_20px_40px_-28px_rgba(0,0,0,0.6),0_2px_8px_-4px_rgba(0,0,0,0.35)] transition-[box-shadow,background-color] duration-300 hover:bg-surface-sunken/80 hover:shadow-[0_1px_0_0_rgba(255,255,255,0.05)_inset,0_28px_56px_-28px_rgba(0,0,0,0.7),0_4px_12px_-4px_rgba(0,0,0,0.4)] hover:ring-line focus-within:ring-accent/40"
    >
      <div className="rounded-card border border-line/60 bg-surface-raised p-4 sm:p-5">
        <header className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-accent/10 text-accent ring-1 ring-accent/15">
              <RoleIcon aria-hidden className="size-5" strokeWidth={1.75} />
            </span>
            <h4 className="truncate text-sm font-semibold tracking-tight">{title}</h4>
          </div>
          <StatusChip status={status} />
        </header>

        <div
          role="tablist"
          aria-label={`${title} source`}
          className="relative mt-4 flex gap-1 rounded-control bg-surface-sunken p-1 ring-1 ring-line/50"
        >
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              ref={(element) => {
                tabRefs.current[id] = element;
              }}
              type="button"
              role="tab"
              id={`source-tab-${role}-${id}`}
              aria-selected={activeTab === id}
              aria-controls={`source-panel-${role}`}
              onClick={() => setActiveTab(id)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-[0.4rem] px-2 py-2 text-xs font-medium text-ink-muted transition-colors duration-200 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent aria-selected:text-ink"
            >
              <Icon aria-hidden className="size-3.5" strokeWidth={1.75} />
              {label}
            </button>
          ))}
          <span
            ref={underlineRef}
            aria-hidden
            className="absolute bottom-1 left-0 h-0.5 w-0 rounded-full bg-accent"
          />
        </div>

        <div
          ref={panelRef}
          role="tabpanel"
          id={`source-panel-${role}`}
          aria-labelledby={`source-tab-${role}-${activeTab}`}
          className="mt-4 min-h-36"
        >
          {activeTab === "upload" && <UploadTab role={role} onStatus={onStatus} />}
          {activeTab === "drive" && <DriveTab role={role} onStatus={onStatus} />}
          {activeTab === "onedrive" && <OneDriveTab role={role} onStatus={onStatus} />}
        </div>
      </div>
    </article>
  );
}
