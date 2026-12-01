export const MAX_DATA_BYTES = 50 * 1024 * 1024;
export const MAX_ZIP_BYTES = 100 * 1024 * 1024;
export const MAX_ZIPPED_CSV_BYTES = 512 * 1024 * 1024;

export function datasetSizeError(file: File) {
  if (!file.size) return "Choose a nonempty dataset.";
  if (/\.zip$/i.test(file.name)) {
    return file.size > MAX_ZIP_BYTES ? "Choose a ZIP up to 100 MiB." : null;
  }
  return file.size > MAX_DATA_BYTES ? "Choose a CSV or XLSX up to 50 MiB." : null;
}
export const PREVIEW_ROWS = 20;
export const PREVIEW_COLUMNS = 40;

export type ColumnProfile = {
  name: string;
  present: number;
  types: Partial<Record<"number" | "text" | "boolean" | "date", number>>;
  min?: number;
  max?: number;
};

export const IMAGE_FINGERPRINT_SIZE = 12;

export type ImageMetadata = {
  width: number;
  height: number;
  fingerprint?: string;
};

export type ImagePreview = {
  column: number;
  rowThumbnails: (number | null)[];
  thumbnails: (string | null)[];
  metadata?: (ImageMetadata | null)[];
};

export type CsvPreview = {
  name: string;
  rowCount: number;
  columnCount: number;
  headers: string[];
  rows: string[][];
  unevenRows: number;
  duplicateRows: number;
  columns: ColumnProfile[];
  images?: ImagePreview;
};

export type CsvReply = { preview: CsvPreview } | { error: string };

export type CsvWorkerMessage = CsvReply | { progress: number };
