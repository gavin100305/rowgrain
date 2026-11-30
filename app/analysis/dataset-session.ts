import type { CsvPreview } from "../csv/preview";

let dataset: CsvPreview | null = null;
const listeners = new Set<() => void>();

export function setDataset(value: CsvPreview) {
  dataset = value;
  for (const listener of listeners) listener();
}

export function getDataset() {
  return dataset;
}

export function getServerDataset() {
  return null;
}

export function subscribeToDataset(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
