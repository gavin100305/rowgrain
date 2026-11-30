import Papa from "papaparse";
import { BlobReader, ZipReader } from "@zip.js/zip.js";

import { MAX_DATA_BYTES, PREVIEW_COLUMNS, PREVIEW_ROWS, type ColumnProfile, type CsvPreview, type CsvReply } from "./preview";

const peek = (value: string) => value.length > 240 ? value.slice(0, 240) + "…" : value;

function profileRow(preview: CsvPreview, row: string[]) {
  if (!preview.columnCount) {
    preview.columnCount = row.length;
    preview.columns = row.map((value, index) => ({ name: peek(value.trim() || `Column ${index + 1}`), present: 0, types: {} }));
    preview.headers = preview.columns.slice(0, PREVIEW_COLUMNS).map(({ name }) => name);
    return;
  }

  preview.rowCount++;
  if (row.length !== preview.columnCount) preview.unevenRows++;
  if (preview.rows.length < PREVIEW_ROWS) preview.rows.push(row.slice(0, PREVIEW_COLUMNS).map(peek));

  preview.columns.forEach((column, index) => {
    const value = row[index]?.trim();
    if (!value) return;
    column.present++;
    const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) ? Number(value) : NaN;
    let type: keyof ColumnProfile["types"] = "text";
    if (Number.isFinite(number)) {
      type = "number";
      column.min = Math.min(column.min ?? number, number);
      column.max = Math.max(column.max ?? number, number);
    } else if (/^(true|false)$/i.test(value)) {
      type = "boolean";
    } else if (/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value) && Number.isFinite(Date.parse(value))) {
      type = "date";
    }
    column.types[type] = (column.types[type] ?? 0) + 1;
  });
}

async function openArchive(file: File) {
  const archive = new ZipReader(new BlobReader(file));
  try {
    const tables = [];
    for await (const entry of archive.getEntriesGenerator()) {
      if (entry.directory || entry.filename.startsWith("__MACOSX/") || !/\.(csv|xlsx)$/i.test(entry.filename)) continue;
      tables.push(entry);
      if (tables.length > 1) break;
    }
    const [entry] = tables;
    if (tables.length !== 1) throw new Error("A ZIP must contain exactly one CSV or XLSX file.");
    if (entry.encrypted) throw new Error("Choose a ZIP without password protection.");
    if (entry.uncompressedSize > MAX_DATA_BYTES) throw new Error("The extracted dataset must be 50 MB or smaller.");

    const chunks: BlobPart[] = [];
    let bytes = 0;
    const writer = new WritableStream<Uint8Array>({
      write(chunk) {
        bytes += chunk.byteLength;
        if (bytes > MAX_DATA_BYTES) throw new Error("The extracted dataset must be 50 MB or smaller.");
        chunks.push(chunk.slice());
      },
    });
    await entry.getData(writer, { useWebWorkers: false, checkSignature: true });
    return new File(chunks, entry.filename.split("/").pop() || entry.filename);
  } finally {
    await archive.close();
  }
}

async function checkWorkbook(file: File) {
  const archive = new ZipReader(new BlobReader(file));
  try {
    let expandedSize = 0;
    for await (const entry of archive.getEntriesGenerator()) {
      if (entry.directory) continue;
      if (expandedSize + entry.uncompressedSize > MAX_DATA_BYTES) throw new Error("The expanded workbook must be 50 MB or smaller.");
      await entry.getData(new WritableStream<Uint8Array>({
        write(chunk) {
          expandedSize += chunk.byteLength;
          if (expandedSize > MAX_DATA_BYTES) throw new Error("The expanded workbook must be 50 MB or smaller.");
        },
      }), { useWebWorkers: false, checkSignature: true });
    }
  } finally {
    await archive.close();
  }
}

self.onmessage = async ({ data: file }: MessageEvent<File>) => {
  const reply = (message: CsvReply) => self.postMessage(message);
  try {
    if (!file.size || file.size > MAX_DATA_BYTES) throw new Error("Choose a nonempty dataset up to 50 MB.");
    const source = /\.zip$/i.test(file.name) ? await openArchive(file) : file;
    const preview: CsvPreview = {
      name: source.name, rowCount: 0, columnCount: 0, headers: [], rows: [], unevenRows: 0, duplicateRows: 0, columns: [],
    };

    const seenRows = new Set<string>();
    function addRow(row: string[]) {
      if (preview.columnCount) {
        const key = JSON.stringify(row);
        if (seenRows.has(key)) preview.duplicateRows++;
        else seenRows.add(key);
      }
      profileRow(preview, row);
    }

    if (/\.xlsx$/i.test(source.name)) {
      await checkWorkbook(source);
      const { readSheet } = await import("read-excel-file/web-worker");
      const rows = await readSheet(source, 1, { parseNumber: (value) => value });
      for (const row of rows) {
        addRow(row.map((cell) => cell instanceof Date ? cell.toISOString() : String(cell ?? "")));
      }
    } else {
      let text: string;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(await source.arrayBuffer());
      } catch {
        throw new Error("Save the CSV as UTF-8 and try again.");
      }
      if (!text.trim() || text.includes("\0")) throw new Error("This file doesn’t contain readable CSV text.");
      let malformed = false;
      Papa.parse<string[]>(text, {
        delimitersToGuess: [",", ";", "\t"],
        skipEmptyLines: "greedy",
        step({ data, errors }, parser) {
          if (errors.some((error) => error.type === "Quotes")) {
            malformed = true;
            parser.abort();
            return;
          }
          addRow(data);
        },
      });
      if (malformed) throw new Error("The CSV has an unclosed quoted field. Check the file and try again.");
    }
    if (!preview.columnCount) throw new Error("Add a header row to the dataset and try again.");
    reply({ preview });
  } catch (error) {
    reply({ error: error instanceof Error ? error.message : "This dataset couldn’t be read." });
  }
};
