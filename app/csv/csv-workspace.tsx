"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, FileSpreadsheet, LoaderCircle, X } from "lucide-react";
import { FileUpload } from "./file-upload";
import { MAX_CSV_BYTES, type CsvPreview, type CsvReply } from "./preview";

export function CsvWorkspace() {
  const dialog = useRef<HTMLDialogElement>(null);
  const worker = useRef<Worker | null>(null);
  const openedByDrag = useRef(false);
  const focusPreview = useRef<HTMLHeadingElement>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<CsvPreview | null>(null);

  const open = useCallback((fromDrag = false) => {
    if (!dialog.current || dialog.current.open) return;
    openedByDrag.current = fromDrag;
    setError("");
    dialog.current.showModal();
  }, []);

  const importFile = useCallback((files: FileList) => {
    openedByDrag.current = false;
    setDragging(false);
    if (worker.current) return;
    const file = files[0];
    if (!file) return;
    if (files.length !== 1 || !/\.csv$/i.test(file.name)) {
      setError("Choose one .csv file at a time.");
      return;
    }
    if (!file.size || file.size > MAX_CSV_BYTES) {
      setError(file.size ? "Choose a CSV smaller than 50 MB." : "This file is empty. Choose a CSV with a header row.");
      return;
    }

    setError("");
    setLoading(file.name);
    let active: Worker;
    try {
      active = new Worker(new URL("./csv.worker.ts", import.meta.url), { type: "module" });
      worker.current = active;
    } catch {
      setLoading(null);
      setError("The CSV reader couldn’t start. Reload the page and try again.");
      return;
    }

    const finish = (result: CsvReply) => {
      if (worker.current !== active) return;
      active.terminate();
      worker.current = null;
      setLoading(null);
      if ("error" in result) {
        setError(result.error);
      } else {
        setPreview(result.preview);
        dialog.current?.close();
      }
    };

    active.onmessage = ({ data }: MessageEvent<CsvReply>) => finish(data);
    const failed = () => finish({ error: "The CSV reader stopped unexpectedly. Try the file again." });
    active.onerror = failed;
    active.onmessageerror = failed;
    active.postMessage(file);
  }, []);

  useEffect(() => {
    if (preview) focusPreview.current?.focus();
  }, [preview]);

  useEffect(() => {
    const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files");

    function reveal(event: DragEvent) {
      if (!hasFiles(event)) return;
      event.preventDefault();
      open(true);
      setDragging(true);
    }

    function leave(event: DragEvent) {
      if (event.relatedTarget ||
        (event.clientX > 0 && event.clientY > 0 && event.clientX < innerWidth && event.clientY < innerHeight)) return;
      setDragging(false);
      if (openedByDrag.current) dialog.current?.close();
    }

    function drop(event: DragEvent) {
      if (!hasFiles(event) || !event.dataTransfer) return;
      event.preventDefault();
      setDragging(false);
      const bounds = dialog.current?.getBoundingClientRect();
      const inside = bounds && event.clientX >= bounds.left && event.clientX <= bounds.right &&
        event.clientY >= bounds.top && event.clientY <= bounds.bottom;
      if (dialog.current?.open && inside) importFile(event.dataTransfer.files);
      else if (openedByDrag.current) dialog.current?.close();
    }

    window.addEventListener("dragenter", reveal);
    window.addEventListener("dragover", reveal);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", reveal);
      window.removeEventListener("dragover", reveal);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      worker.current?.terminate();
      worker.current = null;
    };
  }, [importFile, open]);

  function resetDialog() {
    worker.current?.terminate();
    worker.current = null;
    openedByDrag.current = false;
    setDragging(false);
    setLoading(null);
    setError("");
  }

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3">
        <button type="button" className="primary-upload" onClick={() => open()}>
          {preview ? "Open another CSV" : "Open a CSV"}
          <ArrowUpRight size={16} aria-hidden="true" />
        </button>
        <span className="text-sm text-muted-foreground">or drop one anywhere</span>
      </div>

      <dialog
        className="upload-dialog"
        ref={dialog}
        aria-labelledby="upload-title"
        aria-describedby="upload-description"
        onClose={resetDialog}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="upload-title" className="text-4xl leading-none">Open a dataset</h2>
            <p id="upload-description" className="mt-2 text-sm text-muted-foreground">Your file stays in this browser.</p>
          </div>
          <button type="button" className="upload-close" aria-label="Close upload" onClick={() => dialog.current?.close()}>
            <X size={19} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5">
          {loading ? (
            <div className="upload-progress" role="status">
              <LoaderCircle className="animate-spin text-primary motion-reduce:animate-none" size={22} aria-hidden="true" />
              <span>Reading CSV</span>
              <span className="max-w-full truncate text-sm text-muted-foreground" title={loading}>{loading}</span>
            </div>
          ) : <FileUpload onChange={importFile} dragging={dragging} />}
        </div>
        {error && <p className="upload-error" role="alert">{error}</p>}
        <p className="mt-3 text-xs text-muted-foreground">One UTF-8 CSV · up to 50 MB · first row is the header</p>
      </dialog>

      {preview && (
        <section className="dataset-preview" aria-labelledby="dataset-title">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <FileSpreadsheet className="shrink-0 text-primary" size={21} aria-hidden="true" />
              <div className="min-w-0">
                <h2 id="dataset-title" ref={focusPreview} tabIndex={-1} className="truncate text-2xl" title={preview.name}>{preview.name}</h2>
                <p className="text-xs text-muted-foreground">Dataset preview</p>
              </div>
            </div>
            <p className="text-sm tabular-nums text-muted-foreground">
              <strong className="text-foreground">{preview.rowCount.toLocaleString()}</strong> rows
              <span aria-hidden="true"> · </span>
              <strong className="text-foreground">{preview.columnCount.toLocaleString()}</strong> columns
            </p>
          </div>
          {preview.unevenRows > 0 && (
            <p className="border-t border-border px-5 py-3 text-sm text-muted-foreground">
              {preview.unevenRows.toLocaleString()} {preview.unevenRows === 1 ? "row has" : "rows have"} a different number of fields than the header.
            </p>
          )}
          {preview.rows.length ? (
            <>
              <div className="overflow-x-auto border-y border-border" tabIndex={0} role="region" aria-label="CSV preview table">
                <table className="dataset-table">
                  <thead><tr><th scope="col">Row</th>{preview.headers.map((header, index) => <th scope="col" key={index} title={header}>{header}</th>)}</tr></thead>
                  <tbody>
                    {preview.rows.map((row, index) => (
                      <tr key={index}>
                        <th scope="row">{index + 1}</th>
                        {preview.headers.map((_, column) => <td key={column} title={row[column]}>{row[column] || <span aria-label="Empty">—</span>}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="px-5 py-3 text-xs text-muted-foreground">
                Showing {preview.rows.length} of {preview.rowCount.toLocaleString()} rows
                {preview.columnCount > preview.headers.length && ` · First ${preview.headers.length} columns`}
              </p>
            </>
          ) : <p className="border-t border-border px-5 py-4 text-sm text-muted-foreground">This CSV contains headers and no data rows.</p>}
        </section>
      )}
    </>
  );
}
