"use client";

import Image from "next/image";
import { ImageOff } from "lucide-react";
import { useState } from "react";
import type { CsvPreview, ImagePreview } from "../csv/preview";
import { ImageQuality } from "./image-quality";

export type ImageSelection = { label: string; rows: number[] };

const filters = [
  { id: "all", label: "All rows" },
  { id: "available", label: "With images" },
  { id: "unavailable", label: "Unavailable" },
  { id: "blank", label: "No image path" },
] as const;

export function ImageGallery({ dataset, images, selection, onClear, onBack }: {
  dataset: CsvPreview;
  images: ImagePreview;
  selection: ImageSelection | null;
  onClear: () => void;
  onBack: () => void;
}) {
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all");
  const [query, setQuery] = useState("");
  const matchingRows = selection ? new Set(selection.rows) : null;
  const term = query.trim().toLowerCase();
  const items = dataset.rows.flatMap((values, row) => {
    if (matchingRows && !matchingRows.has(row)) return [];
    const reference = images.rowThumbnails[row];
    const thumbnail = reference == null ? null : images.thumbnails[reference];
    const metadata = reference == null ? null : images.metadata?.[reference];
    const status = thumbnail ? "available" : reference == null ? "blank" : "unavailable";
    const path = values[images.column]?.trim() ?? "";
    return [{ row, thumbnail, metadata, status, path }];
  });
  const visible = items.filter(({ status, path, row }) =>
    (filter === "all" || status === filter) && (!term || path.toLowerCase().includes(term) || `row ${row + 1}`.includes(term)));

  return (
    <div className="image-gallery">
      <header className="image-gallery-header">
        <div>
          <h2>Image gallery</h2>
          <p>First {dataset.rows.length.toLocaleString()} of {dataset.rowCount.toLocaleString()} dataset rows</p>
        </div>
        {selection && <button type="button" className="analysis-text-action" onClick={onBack}>Back to charts</button>}
      </header>
      <ImageQuality images={images} open={!selection} />
      {selection && (
        <div className="image-gallery-selection">
          <p><span>Chart selection</span><strong>{selection.label}</strong></p>
          <button type="button" className="analysis-text-action" onClick={() => {
            setFilter("all");
            setQuery("");
            onClear();
          }}>Show all sampled rows</button>
        </div>
      )}
      <div className="image-gallery-toolbar">
        <div className="image-gallery-filters" role="group" aria-label="Image status">
          {filters.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {label} <span>{id === "all" ? items.length : items.filter(({ status }) => status === id).length}</span>
            </button>
          ))}
        </div>
        <label className="image-gallery-search">Search rows or image paths
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
      </div>
      <p role="status" className="image-gallery-count">Showing {visible.length} of {items.length} {items.length === 1 ? "row" : "rows"}.</p>
      {visible.length ? (
        <ul className="image-gallery-grid">
          {visible.map(({ row, thumbnail, metadata, status, path }) => (
            <li key={row}>
              <div className="image-gallery-frame">
                {thumbnail ? <Image src={thumbnail} alt={`Image for row ${row + 1}`} width={96} height={96} unoptimized /> : (
                  <span><ImageOff size={20} aria-hidden="true" />{status === "blank" ? "No image path" : "Image unavailable"}</span>
                )}
              </div>
              <div className="image-gallery-caption">
                <strong>Row {row + 1}</strong>
                {metadata && <span>{metadata.width} × {metadata.height} px</span>}
                {path && <span title={path}>{path}</span>}
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="image-gallery-empty">{items.length ? "No rows match these filters." : "No sampled rows match this chart selection."}</p>}
    </div>
  );
}
