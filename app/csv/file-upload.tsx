"use client";

import { useRef } from "react";
import { Upload } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

// Adapted from Aceternity UI File Upload. The dialog handles the page-wide drag lifecycle.
export function FileUpload({ onChange, dragging }: {
  onChange: (files: FileList) => void;
  dragging: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const reduced = useReducedMotion();

  return (
    <div className="upload-zone" data-dragging={dragging}>
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={(event) => {
          if (event.currentTarget.files?.length) onChange(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
      />
      <motion.button
        type="button"
        className="upload-zone-button"
        initial="idle"
        animate={dragging ? "lift" : "idle"}
        whileHover="lift"
        onClick={() => input.current?.click()}
      >
        <span className="upload-grid" aria-hidden="true" />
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
            <Upload size={22} strokeWidth={1.6} />
          </motion.span>
        </span>
        <span className="upload-zone-title">{dragging ? "Drop your CSV here" : "Choose a CSV file"}</span>
        <span className="upload-zone-hint">Drag it here or click to browse</span>
      </motion.button>
    </div>
  );
}
