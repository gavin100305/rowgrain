export const MAX_CSV_BYTES = 50 * 1024 * 1024;
export const PREVIEW_ROWS = 20;
export const PREVIEW_COLUMNS = 40;

export type CsvPreview = {
  name: string;
  rowCount: number;
  columnCount: number;
  headers: string[];
  rows: string[][];
  unevenRows: number;
};

export type CsvReply = { preview: CsvPreview } | { error: string };
