import Papa from "papaparse";

import { MAX_CSV_BYTES, PREVIEW_COLUMNS, PREVIEW_ROWS, type CsvPreview, type CsvReply } from "./preview";

self.onmessage = async ({ data: file }: MessageEvent<File>) => {
  const reply = (message: CsvReply) => self.postMessage(message);

  if (!file.size || file.size > MAX_CSV_BYTES) {
    reply({ error: file.size ? "Choose a CSV smaller than 50 MB." : "This file is empty. Choose a CSV with a header row." });
    return;
  }

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    reply({ error: "This file couldn’t be read as UTF-8. Save it as a UTF-8 CSV and try again." });
    return;
  }
  if (!text.trim() || text.includes("\0")) {
    reply({ error: "This file doesn’t contain readable CSV text. Export it as a CSV and try again." });
    return;
  }

  const preview: CsvPreview = { name: file.name, rowCount: 0, columnCount: 0, headers: [], rows: [], unevenRows: 0 };
  const peek = (value: string) => value.length > 240 ? value.slice(0, 240) + "…" : value;

  try {
    let malformed = false;
    Papa.parse<string[]>(text, {
      delimitersToGuess: [",", ";", "\t"],
      skipEmptyLines: true,
      step({ data, errors }, parser) {
        if (errors.some((error) => error.type === "Quotes")) {
          malformed = true;
          parser.abort();
          return;
        }
        if (!preview.columnCount) {
          preview.columnCount = data.length;
          preview.headers = data.slice(0, PREVIEW_COLUMNS).map((value, index) => peek(value.trim() || `Column ${index + 1}`));
          return;
        }
        preview.rowCount++;
        if (data.length !== preview.columnCount) preview.unevenRows++;
        if (preview.rows.length < PREVIEW_ROWS) preview.rows.push(data.slice(0, PREVIEW_COLUMNS).map(peek));
      },
    });
    reply(malformed
      ? { error: "The CSV has a malformed quoted field. Check for unclosed quotes and export it again." }
      : { preview });
  } catch {
    reply({ error: "This CSV couldn’t be parsed. Export it again and retry." });
  }
};
