export const MAX_DATA_BYTES = 50 * 1024 * 1024;
export const PREVIEW_ROWS = 20;
export const PREVIEW_COLUMNS = 40;

export type ColumnProfile = {
  name: string;
  present: number;
  types: Partial<Record<"number" | "text" | "boolean" | "date", number>>;
  min?: number;
  max?: number;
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
};

export type CsvReply = { preview: CsvPreview } | { error: string };
