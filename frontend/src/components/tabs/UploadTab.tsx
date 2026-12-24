import { useRef, useState, type DragEvent } from "react";
import { FileText, LoaderCircle, Upload } from "lucide-react";
import { uploadFile } from "../../lib/api";
import type { Role, SourceStatus } from "../../lib/types";

const ROLE_ACCEPT: Record<Role, string> = {
  meeting: ".xlsx",
  bom: ".xlsb",
  master: ".xlsb",
  plan: ".xlsb",
};

interface UploadTabProps {
  role: Role;
  onStatus: (status: SourceStatus) => void;
}

export default function UploadTab({ role, onStatus }: UploadTabProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  async function handleFile(file: File) {
    setFileName(file.name);
    setError(null);
    setUploading(true);
    try {
      onStatus(await uploadFile(role, file));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Upload failed. Try again.");
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-2.5 rounded-control border border-dashed px-4 py-7 text-center transition-colors duration-200 ${
          dragging ? "border-accent bg-accent/10" : "border-line bg-surface-sunken/50"
        }`}
      >
        <input
          ref={inputRef}
          id={`upload-input-${role}`}
          type="file"
          accept={ROLE_ACCEPT[role]}
          aria-label="Upload file"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleFile(file);
            event.target.value = "";
          }}
        />
        <span className="flex size-9 items-center justify-center rounded-full bg-surface-raised text-accent ring-1 ring-line/70">
          <Upload aria-hidden className="size-4" strokeWidth={1.75} />
        </span>
        <p className="text-xs leading-relaxed text-ink-muted">
          Drag and drop your file here, or{" "}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="rounded-sm font-medium text-accent underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            browse
          </button>
        </p>
        {fileName && (
          <p className="flex max-w-full items-center gap-1.5 text-[11px] text-ink-muted">
            <FileText aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />
            <span className="truncate">{fileName}</span>
            {uploading && (
              <LoaderCircle aria-hidden className="size-3.5 shrink-0 animate-spin text-accent" strokeWidth={2} />
            )}
          </p>
        )}
        {uploading && (
          <span role="status" className="sr-only">
            Uploading {fileName}
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
