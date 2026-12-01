"use client";

import { useRef } from "react";
import { Upload } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { CsvPreview } from "./preview";

const progressPixels = 20;

function UploadProgress({ percent }: { percent: number | null }) {
  const filled = Math.floor((percent ?? 0) * progressPixels / 100);
  return (
    <div className="upload-progress" data-indeterminate={percent === null}>
      <progress className="sr-only" max={100} value={percent ?? undefined} aria-label="Dataset import progress" />
      <div className="upload-progress-pixels" aria-hidden="true">
        {Array.from({ length: progressPixels }, (_, index) => (
          <span key={index} data-filled={index < filled} style={{ animationDelay: `${index * 65}ms` }} />
        ))}
      </div>
      <span className="upload-progress-percent" aria-hidden="true">{percent !== null && `${percent}%`}</span>
    </div>
  );
}

// Adapted from Aceternity UI File Upload. The workspace handles drag and drop.
export function FileUpload({ onChange, dragging, loading, progress, ready }: {
  onChange: (files: FileList) => void;
  dragging: boolean;
  loading: string | null;
  progress: number | null;
  ready: CsvPreview | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const reduced = useReducedMotion();

  return (
    <div className="upload-zone" data-dragging={dragging}>
      <input
        ref={input}
        type="file"
        accept=".csv,.xlsx,.zip"
        hidden
        onChange={(event) => {
          if (event.currentTarget.files?.length) onChange(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
      />
      {loading || ready ? (
        <div className="upload-handoff" data-ready={!!ready}>
          <div className="upload-handoff-copy" role="status">
            <p className="upload-handoff-title">{ready ? "Dataset ready" : "Reading dataset…"}</p>
            <div className="upload-handoff-facts">
              <p className="upload-handoff-name" title={ready?.name ?? loading ?? undefined}>{ready?.name ?? loading}</p>
              {ready && <p>{ready.rowCount.toLocaleString()} rows · {ready.columnCount.toLocaleString()} columns</p>}
            </div>
            {ready && <p className="upload-handoff-next">Opening analysis…</p>}
          </div>
          <UploadProgress percent={ready ? 100 : progress} />
        </div>
      ) : <motion.button
        type="button"
        className="upload-zone-button"
        initial="idle"
        animate={dragging ? "lift" : "idle"}
        whileHover="lift"
        onClick={() => input.current?.click()}
      >
        <span className="upload-tile-stack" aria-hidden="true">
          <motion.span
            className="upload-tile-outline"
            variants={{ idle: { opacity: 0.4 }, lift: { opacity: 1 } }}
          />
          <motion.span
            className="upload-tile"
            variants={{ idle: { x: 0, y: 0 }, lift: { x: reduced ? 0 : 10, y: reduced ? 0 : -10 } }}
            transition={{ type: "spring", stiffness: 390, damping: 27 }}
          >
            <Upload size={24} strokeWidth={1.6} />
          </motion.span>
        </span>
        <span className="upload-zone-title">{dragging ? "Drop your dataset here" : "Drag your dataset here"}</span>
        <span className="upload-browse">Browse files</span>
      </motion.button>}
    </div>
  );
}
