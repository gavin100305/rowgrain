import { IMAGE_FINGERPRINT_SIZE, PREVIEW_ROWS, type CsvPreview } from "../csv/preview";

const storageKey = "rowgrain:dataset:v1";
export type DatasetSession = { dataset: CsvPreview; saved: boolean; revision: number };

let revision = 0;

let session: DatasetSession | null | undefined;
const listeners = new Set<() => void>();

function updateSession(value: DatasetSession | null) {
  session = value;
  for (const listener of listeners) listener();
}

function isPreview(value: CsvPreview | null): value is CsvPreview {
  return !!value &&
    typeof value.name === "string" &&
    Number.isSafeInteger(value.rowCount) && value.rowCount >= 0 &&
    Number.isSafeInteger(value.columnCount) && value.columnCount > 0 &&
    Number.isSafeInteger(value.unevenRows) &&
    Number.isSafeInteger(value.duplicateRows) &&
    Array.isArray(value.headers) && value.headers.every((header) => typeof header === "string") &&
    Array.isArray(value.rows) && value.rows.every((row) => Array.isArray(row) && row.every((cell) => typeof cell === "string")) &&
    Array.isArray(value.columns) && value.columns.length === value.columnCount &&
    value.columns.every((column) => column && typeof column.name === "string" &&
      Number.isSafeInteger(column.present) && column.present >= 0 && column.present <= value.rowCount &&
      column.types && typeof column.types === "object" && !Array.isArray(column.types) &&
      Object.values(column.types).every((count) => Number.isSafeInteger(count)));
}

function discardInvalidImages(dataset: CsvPreview) {
  const images = dataset.images;
  if (!images) return;
  const { column, rowThumbnails, thumbnails } = images;
  if (!Number.isInteger(column) || column < 0 || column >= dataset.headers.length ||
    !Array.isArray(thumbnails) || thumbnails.length > PREVIEW_ROWS ||
    !thumbnails.every((thumbnail) => thumbnail === null ||
      (typeof thumbnail === "string" && thumbnail.length <= 64 * 1024 && /^data:image\/(?:webp|png);base64,[a-z\d+/]+=*$/i.test(thumbnail))) ||
    !Array.isArray(rowThumbnails) || rowThumbnails.length !== dataset.rows.length ||
    !rowThumbnails.every((index) => index === null ||
      (Number.isInteger(index) && index >= 0 && index < thumbnails.length))) {
    delete dataset.images;
    return;
  }
  const { metadata } = images;
  if (metadata !== undefined && (!Array.isArray(metadata) || metadata.length !== thumbnails.length ||
    !metadata.every((item) => item === null || (item &&
      Number.isSafeInteger(item.width) && item.width > 0 &&
      Number.isSafeInteger(item.height) && item.height > 0 &&
      (item.fingerprint === undefined || (typeof item.fingerprint === "string" &&
        item.fingerprint.length === IMAGE_FINGERPRINT_SIZE ** 2 * 4 && /^[A-Za-z0-9+/]+$/.test(item.fingerprint))))))) {
    delete images.metadata;
  }
}

export function setDataset(dataset: CsvPreview) {
  revision++;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(dataset));
  } catch {
    // A failed replacement must not leave the previous dataset waiting on reload.
    try { window.localStorage.removeItem(storageKey); } catch { /* Storage may be disabled. */ }
    updateSession({ dataset, saved: false, revision });
    return;
  }
  updateSession({ dataset, saved: true, revision });
}

export function clearDataset() {
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    return false;
  }
  updateSession(null);
  return true;
}

export function getDatasetSession() {
  if (typeof window === "undefined") return null;
  if (session !== undefined) return session;
  try {
    const stored = window.localStorage.getItem(storageKey);
    const dataset = stored ? JSON.parse(stored) as CsvPreview | null : null;
    if (isPreview(dataset)) {
      discardInvalidImages(dataset);
      session = { dataset, saved: true, revision };
    } else {
      session = null;
    }
  } catch {
    session = null;
  }
  return session;
}

export function getServerDataset() {
  return null;
}

export function subscribeToDataset(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
