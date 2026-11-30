import type { CsvPreview } from "../csv/preview";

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
    session = isPreview(dataset) ? { dataset, saved: true, revision } : null;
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
