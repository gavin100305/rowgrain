"use client";

import Link from "next/link";
import { startTransition, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { getDatasetSession, getServerDataset, setDataset, subscribeToDataset } from "../analysis/dataset-session";
import { transitionToAnalysis } from "../analysis/transition";
import { UPLOAD_WAVE, UPLOAD_WAVE_MS, type UploadWaveOrigin } from "./upload-wave";
import { FileUpload } from "./file-upload";
import { datasetSizeError, type CsvPreview, type CsvReply, type CsvWorkerMessage } from "./preview";

export function CsvWorkspace() {
  const router = useRouter();
  const session = useSyncExternalStore(subscribeToDataset, getDatasetSession, getServerDataset);
  const worker = useRef<Worker | null>(null);
  const uploadCard = useRef<HTMLDivElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [ready, setReady] = useState<CsvPreview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => () => worker.current?.terminate(), []);

  useEffect(() => {
    if (!ready) return;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const card = uploadCard.current?.getBoundingClientRect();
    if (!reducedMotion && card) {
      const top = Math.max(0, Math.min(innerHeight, card.top));
      const bottom = Math.max(0, Math.min(innerHeight, card.bottom));
      window.dispatchEvent(new CustomEvent<UploadWaveOrigin>(UPLOAD_WAVE, {
        detail: { x: card.left + card.width / 2, y: (top + bottom) / 2 },
      }));
    }
    router.prefetch("/analysis");
    const delay = reducedMotion ? 90 : UPLOAD_WAVE_MS;
    const timer = window.setTimeout(() => {
      setDataset(ready);
      transitionToAnalysis(() => startTransition(() => {
        router.push("/analysis");
        setReady(null);
      }));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [ready, router]);

  function importFile(files: FileList) {
    if (worker.current || ready || !files.length) return;
    const file = files[0];
    if (files.length !== 1 || !/\.(csv|xlsx|zip)$/i.test(file.name)) {
      setError("Choose one CSV, XLSX, or ZIP file.");
      return;
    }
    const sizeError = datasetSizeError(file);
    if (sizeError) {
      setError(sizeError);
      return;
    }
    setError("");
    setProgress(null);
    setLoading(file.name);
    let active: Worker;
    try {
      active = new Worker(new URL("./csv.worker.ts", import.meta.url), { type: "module" });
      worker.current = active;
    } catch {
      setLoading(null);
      setError("The dataset reader couldn’t start. Reload the page and try again.");
      return;
    }

    function finish(result: CsvReply) {
      if (worker.current !== active) return;
      active.terminate();
      worker.current = null;
      setLoading(null);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setReady(result.preview);
    }

    active.onmessage = ({ data }: MessageEvent<CsvWorkerMessage>) => {
      if (worker.current !== active) return;
      if ("progress" in data) setProgress(data.progress);
      else finish(data);
    };
    const failed = () => finish({ error: "The dataset reader stopped. Try the file again." });
    active.onerror = failed;
    active.onmessageerror = failed;
    active.postMessage(file);
  }

  const percent = ready ? 100 : progress;

  return (
    <section id="dataset" className="workspace" aria-labelledby="upload-title">
      <div ref={uploadCard} className="import-card"
        data-loading={!!loading}
        data-dragging={dragging}
        onDragEnter={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          dragDepth.current++;
          setDragging(true);
        }}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = loading || ready ? "none" : "copy";
        }}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (!dragDepth.current) setDragging(false);
        }}
        onDrop={(event) => {
          if (!event.dataTransfer.files.length) return;
          event.preventDefault();
          dragDepth.current = 0;
          setDragging(false);
          importFile(event.dataTransfer.files);
        }}
      >
        <div className="import-field">
          <div className="import-heading">
            <h2 id="upload-title">Open a dataset</h2>
            <p>Your file stays in this browser.</p>
          </div>
          <FileUpload onChange={importFile} dragging={dragging} busy={!!loading} ready={ready} />
          <p className="format-strip"><span>CSV</span><span>XLSX</span><span>ZIP</span><span>ZIP up to 100 MiB</span></p>
          <p className="import-status" role="status">
            {loading ? `Reading ${loading}…` : ready && "Opening analysis…"}
          </p>
          {(loading || ready) && (
            <div className="import-progress">
              <progress max={100} value={percent ?? undefined} aria-label="Dataset import progress" />
              {percent !== null && <span aria-hidden="true">{percent}%</span>}
            </div>
          )}
          {error && <p className="upload-error" role="alert">{error}</p>}
        </div>
        {session && (
          <p className="import-note">
            <Link className="analysis-text-action" href="/analysis">Resume {session.dataset.name}</Link>
          </p>
        )}
        <p className="import-note">CSV and XLSX uploads can be up to 50 MiB. A ZIP can contain one CSV up to 512 MiB extracted or one XLSX up to 50 MiB. Excel uses the first sheet. Use the first row for headers.</p>
        <p className="import-note">For ZIP image previews, add an <code>image_path</code> column with paths relative to the table, such as <code>images/photo.webp</code>. Use PNG, JPEG, or WebP files up to 8 MiB each.</p>
        <p className="import-note">You can also open a ZIP with paired MNIST IDX image and label files.</p>
      </div>
    </section>
  );
}
