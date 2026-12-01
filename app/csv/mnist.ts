import type { FileEntry } from "@zip.js/zip.js";
import { makeImagePreview } from "./archive-images";
import { PREVIEW_ROWS, type ImageMetadata, type ImagePreview } from "./preview";

const splitNames = { t10k: "test", train: "train" } as const;
const maxEntryBytes = 64 * 1024 * 1024;

export function mnistEntryName(path: string) {
  const name = path.replaceAll("\\", "/").split("/").pop()?.toLowerCase().replace(".idx", "-idx");
  return name && /^(train|t10k)-(images-idx3|labels-idx1)-ubyte$/.test(name) ? name : undefined;
}

async function readEntry(entry: FileEntry, onBytes: (bytes: number) => void) {
  if (entry.encrypted) throw new Error("Choose a ZIP without password protection.");
  if (entry.uncompressedSize > maxEntryBytes) throw new Error("Each extracted MNIST file must be 64 MiB or smaller.");
  const bytes = new Uint8Array(entry.uncompressedSize);
  let offset = 0;
  await entry.getData(new WritableStream<Uint8Array>({
    write(chunk) {
      if (offset + chunk.length > bytes.length) throw new Error("The MNIST entry exceeds its declared size.");
      bytes.set(chunk, offset);
      offset += chunk.length;
      onBytes(chunk.length);
    },
  }), { useWebWorkers: false, checkSignature: true });
  if (offset !== bytes.length) throw new Error("The MNIST entry is incomplete.");
  return bytes;
}

export async function readMnist(
  entries: FileEntry[], addRow: (row: string[]) => void, reportProgress: (percent: number) => void,
): Promise<ImagePreview> {
  const files = new Map<string, FileEntry>();
  for (const entry of entries) {
    const name = mnistEntryName(entry.filename);
    if (!name) continue;
    const previous = files.get(name);
    if (previous) {
      if (entry.signature === undefined || previous.signature !== entry.signature || previous.uncompressedSize !== entry.uncompressedSize) {
        throw new Error(`The ZIP contains different copies of ${name}.`);
      }
    } else {
      files.set(name, entry);
    }
  }

  const pairs = Object.entries(splitNames).flatMap(([prefix, split]) => {
    const images = files.get(`${prefix}-images-idx3-ubyte`);
    const labels = files.get(`${prefix}-labels-idx1-ubyte`);
    if (!images && !labels) return [];
    if (!images || !labels) throw new Error(`The MNIST ${split} split needs both its image and label files.`);
    return [{ split, images, labels }];
  });
  const total = pairs.reduce((sum, { images, labels }) => sum + images.uncompressedSize + labels.uncompressedSize, 0);
  let processed = 0;
  let percent = 0;
  function onBytes(bytes: number) {
    processed += bytes;
    const next = Math.min(99, Math.floor(processed / total * 100));
    if (next > percent) {
      percent = next;
      reportProgress(percent);
    }
  }

  reportProgress(0);
  addRow(["label", "split", "ink_pixels", "total_intensity", "image"]);
  const thumbnails: (string | null)[] = [];
  const metadata: (ImageMetadata | null)[] = [];
  for (const { split, images, labels } of pairs) {
    const labelBytes = await readEntry(labels, onBytes);
    const imageBytes = await readEntry(images, onBytes);
    if (labelBytes.length < 8 || imageBytes.length < 16) throw new Error(`The MNIST ${split} split has an incomplete IDX header.`);
    const imageHeader = new DataView(imageBytes.buffer);
    const labelHeader = new DataView(labelBytes.buffer);
    const count = imageHeader.getUint32(4);
    const height = imageHeader.getUint32(8);
    const width = imageHeader.getUint32(12);
    const pixels = height * width;
    if (imageHeader.getUint32(0) !== 2051 || labelHeader.getUint32(0) !== 2049 ||
      !width || !height || width > 4096 || height > 4096 || pixels > 1024 * 1024 ||
      !count || count > 1_000_000 ||
      labelHeader.getUint32(4) !== count || labelBytes.length !== 8 + count ||
      (imageBytes.length - 16) / pixels !== count) {
      throw new Error(`The MNIST ${split} split has invalid IDX dimensions or mismatched image and label counts.`);
    }
    const canvas = thumbnails.length < PREVIEW_ROWS ? new OffscreenCanvas(width, height) : null;
    const context = canvas?.getContext("2d");
    const frame = context?.createImageData(width, height);
    for (let row = 0; row < count; row++) {
      const start = 16 + row * pixels;
      let ink = 0;
      let intensity = 0;
      for (let i = start; i < start + pixels; i++) {
        const pixel = imageBytes[i];
        if (pixel) ink++;
        intensity += pixel;
      }
      addRow([String(labelBytes[8 + row]), split, String(ink), String(intensity), `${split}/${row + 1}`]);
      if (thumbnails.length >= PREVIEW_ROWS) continue;
      let preview;
      if (canvas && context && frame) {
        for (let i = 0; i < pixels; i++) {
          const gray = imageBytes[start + i];
          const offset = i * 4;
          frame.data[offset] = gray;
          frame.data[offset + 1] = gray;
          frame.data[offset + 2] = gray;
          frame.data[offset + 3] = 255;
        }
        context.putImageData(frame, 0, 0);
        preview = await makeImagePreview(canvas, width, height).catch(() => null);
      }
      thumbnails.push(preview?.thumbnail ?? null);
      metadata.push(preview?.metadata ?? null);
    }
  }
  return { column: 4, rowThumbnails: thumbnails.map((_, index) => index), thumbnails, metadata };
}
