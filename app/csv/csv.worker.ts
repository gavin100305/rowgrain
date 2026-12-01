import Papa from "papaparse";
import { BlobReader, ZipReader } from "@zip.js/zip.js";

import { readArchiveImages } from "./archive-images";
import { mnistEntryName, readMnist } from "./mnist";
import { datasetSizeError, MAX_DATA_BYTES, MAX_ZIPPED_CSV_BYTES, PREVIEW_COLUMNS, PREVIEW_ROWS, type ColumnProfile, type CsvPreview, type CsvWorkerMessage } from "./preview";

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

const csvDelimiters = [",", ";", "\t"];

async function createLargeCsvWriter(addRow: (row: string[]) => void, total: number, reportProgress: (percent: number) => void) {
  const { parse } = await import("csv-parse/browser/esm");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let parser: ReturnType<typeof parse> | undefined;
  let rejectWrite: ((error: Error) => void) | undefined;
  let initialText = "";
  let bytes = 0;
  let lastPercent = 0;

  async function feed(text: string, final = false) {
    if (text.includes("\0")) throw new Error("This file doesn’t contain readable CSV text.");
    if (!parser) {
      initialText += text;
      // Give delimiter detection a bounded sample even if a record spans chunks.
      if (!final && initialText.length < 64 * 1024) return;
      const sample = Papa.parse(initialText.slice(0, 64 * 1024), {
        delimitersToGuess: csvDelimiters, preview: 10, skipEmptyLines: "greedy",
      });
      parser = parse({
        delimiter: sample.meta.delimiter || ",",
        relax_column_count: true,
        max_record_size: 8 * 1024 * 1024,
        on_record(row: string[]) {
          if (row.some((value) => value.trim())) addRow(row);
          return null;
        },
      });
      parser.on("error", (error: Error) => rejectWrite?.(error));
      text = initialText;
      initialText = "";
    }
    const stream = parser;
    try {
      await new Promise<void>((resolve, reject) => {
        rejectWrite = reject;
        if (final) stream.end(text, "utf8", resolve);
        else stream.write(text, "utf8", (error) => error ? reject(error) : resolve());
      });
    } finally {
      rejectWrite = undefined;
    }
  }

  function decode(chunk?: Uint8Array<ArrayBuffer>) {
    try {
      return decoder.decode(chunk, { stream: !!chunk });
    } catch {
      throw new Error("Save the CSV as UTF-8 and try again.");
    }
  }

  return new WritableStream<Uint8Array<ArrayBuffer>>({
    async write(chunk) {
      bytes += chunk.byteLength;
      if (bytes > MAX_ZIPPED_CSV_BYTES) throw new Error("The extracted CSV must be 512 MiB or smaller.");
      await feed(decode(chunk));
      const percent = Math.min(99, Math.floor(bytes / total * 100));
      if (percent > lastPercent) {
        lastPercent = percent;
        reportProgress(percent);
      }
    },
    close() {
      return feed(decode(), true);
    },
    abort() {
      parser?.destroy();
    },
  });
}

async function readArchive(
  file: File, preview: CsvPreview, addRow: (row: string[]) => void,
  reportProgress: (percent: number) => void, imageReferences: { column: number; paths: string[] },
) {
  const archive = new ZipReader(new BlobReader(file));
  try {
    const tables = [];
    const mnistFiles = [];
    for await (const entry of archive.getEntriesGenerator()) {
      if (entry.directory || entry.filename.startsWith("__MACOSX/")) continue;
      if (/\.(csv|xlsx)$/i.test(entry.filename)) {
        tables.push(entry);
        if (tables.length > 1) throw new Error("A ZIP must contain exactly one CSV or XLSX file.");
      } else if (mnistEntryName(entry.filename)) {
        mnistFiles.push(entry);
      }
    }
    const [entry] = tables;
    if (!entry) {
      if (!mnistFiles.length) throw new Error("A ZIP must contain one CSV or XLSX file, or paired MNIST IDX image and label files.");
      preview.images = await readMnist(mnistFiles, (row) => profileRow(preview, row), reportProgress);
      return;
    }
    if (entry.encrypted) throw new Error("Choose a ZIP without password protection.");
    const name = entry.filename.replaceAll("\\", "/").split("/").pop() || entry.filename;
    preview.name = name;
    if (/\.csv$/i.test(name) && entry.uncompressedSize > MAX_DATA_BYTES) {
      if (entry.uncompressedSize > MAX_ZIPPED_CSV_BYTES) throw new Error("The extracted CSV must be 512 MiB or smaller.");
      reportProgress(0);
      const writer = await createLargeCsvWriter(addRow, entry.uncompressedSize, reportProgress);
      await entry.getData(writer, { useWebWorkers: false, checkSignature: true });
    } else {
      if (entry.uncompressedSize > MAX_DATA_BYTES) throw new Error("The extracted XLSX must be 50 MiB or smaller.");

      const chunks: BlobPart[] = [];
      let bytes = 0;
      const writer = new WritableStream<Uint8Array>({
        write(chunk) {
          bytes += chunk.byteLength;
          if (bytes > MAX_DATA_BYTES) throw new Error("The extracted dataset must be 50 MiB or smaller.");
          chunks.push(chunk.slice());
        },
      });
      await entry.getData(writer, { useWebWorkers: false, checkSignature: true });
      await readTable(new File(chunks, name), addRow);
    }
    preview.images = await readArchiveImages(archive, entry.filename, imageReferences.column, imageReferences.paths);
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
      if (expandedSize + entry.uncompressedSize > MAX_DATA_BYTES) throw new Error("The expanded workbook must be 50 MiB or smaller.");
      await entry.getData(new WritableStream<Uint8Array>({
        write(chunk) {
          expandedSize += chunk.byteLength;
          if (expandedSize > MAX_DATA_BYTES) throw new Error("The expanded workbook must be 50 MiB or smaller.");
        },
      }), { useWebWorkers: false, checkSignature: true });
    }
  } finally {
    await archive.close();
  }
}

async function readTable(source: File, addRow: (row: string[]) => void) {
  if (/\.xlsx$/i.test(source.name)) {
    await checkWorkbook(source);
    const { readSheet } = await import("read-excel-file/web-worker");
    const rows = await readSheet(source, 1, { parseNumber: (value) => value });
    for (const row of rows) {
      addRow(row.map((cell) => cell instanceof Date ? cell.toISOString() : String(cell ?? "")));
    }
    return;
  }

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(await source.arrayBuffer());
  } catch {
    throw new Error("Save the CSV as UTF-8 and try again.");
  }
  if (!text.trim() || text.includes("\0")) throw new Error("This file doesn’t contain readable CSV text.");
  let malformed = false;
  Papa.parse<string[]>(text, {
    delimitersToGuess: csvDelimiters,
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

self.onmessage = async ({ data: file }: MessageEvent<File>) => {
  const reply = (message: CsvWorkerMessage) => self.postMessage(message);
  try {
    const sizeError = datasetSizeError(file);
    if (sizeError) throw new Error(sizeError);
    const preview: CsvPreview = {
      name: file.name, rowCount: 0, columnCount: 0, headers: [], rows: [], unevenRows: 0, duplicateRows: 0, columns: [],
    };

    const zipped = /\.zip$/i.test(file.name);
    const imageReferences = { column: -1, paths: [] as string[] };
    const seenRows = new Set<string>();
    function addRow(row: string[]) {
      if (preview.columnCount) {
        const key = JSON.stringify(row);
        if (seenRows.has(key)) preview.duplicateRows++;
        else seenRows.add(key);
        if (imageReferences.column >= 0 && preview.rows.length < PREVIEW_ROWS) {
          imageReferences.paths.push(row[imageReferences.column]?.trim() ?? "");
        }
      } else if (zipped) {
        imageReferences.column = row.slice(0, PREVIEW_COLUMNS).findIndex((name) => name.trim().toLowerCase() === "image_path");
      }
      profileRow(preview, row);
    }

    if (zipped) await readArchive(file, preview, addRow, (progress) => reply({ progress }), imageReferences);
    else await readTable(file, addRow);
    if (!preview.columnCount) throw new Error("Add a header row to the dataset and try again.");
    reply({ preview });
  } catch (error) {
    reply({ error: error instanceof Error ? error.message : "This dataset couldn’t be read." });
  }
};
