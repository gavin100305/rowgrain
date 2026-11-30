"use client";

import { useRef } from "react";
import { Upload } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { CsvPreview } from "./preview";

// Adapted from Aceternity UI File Upload. The workspace handles drag and drop.
export function FileUpload({ onChange, dragging, busy, ready }: {
  onChange: (files: FileList) => void;
  dragging: boolean;
  busy: boolean;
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
      {ready ? (
        <div className="upload-handoff">
          <div className="upload-handoff-copy" role="status">
            <p className="upload-handoff-title">Dataset ready</p>
            <p className="upload-handoff-facts">
              <span className="upload-handoff-name" title={ready.name}>{ready.name}</span>
              <span>{ready.rowCount.toLocaleString()} rows · {ready.columnCount.toLocaleString()} columns</span>
            </p>
            <p className="upload-handoff-next">Opening analysis…</p>
          </div>
        </div>
      ) : <motion.button
        type="button"
        className="upload-zone-button"
        disabled={busy}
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
        <span className="upload-browse">{busy ? "Reading file…" : "Browse files"}</span>
      </motion.button>}
    </div>
  );
}
