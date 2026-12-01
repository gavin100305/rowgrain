import type { FileEntry, ZipReader } from "@zip.js/zip.js";
import type { ImagePreview } from "./preview";

const imageExtensions = /\.(png|jpe?g|webp)$/i;
const maxImageBytes = 8 * 1024 * 1024;
const thumbnailSize = 96;

function relativeImagePath(path: string) {
  const normalized = path.replaceAll("\\", "/");
  if (normalized.startsWith("/") || /^[a-z][a-z\d+.-]*:/i.test(normalized)) return "";
  const parts = normalized.split("/").filter((part) => part && part !== ".");
  return parts.includes("..") ? "" : parts.join("/");
}

async function makeThumbnail(entry: FileEntry) {
  if (!entry.uncompressedSize || entry.uncompressedSize > maxImageBytes || entry.encrypted) return null;
  try {
    const chunks: BlobPart[] = [];
    let bytes = 0;
    const bounded = new WritableStream<Uint8Array<ArrayBuffer>>({
      write(chunk) {
        bytes += chunk.byteLength;
        if (bytes > maxImageBytes) throw new Error("Image exceeds 8 MiB.");
        chunks.push(chunk.slice());
      },
    });
    await entry.getData(bounded, { useWebWorkers: false, checkSignature: true });
    const bitmap = await createImageBitmap(new Blob(chunks));
    try {
      const scale = Math.min(1, thumbnailSize / Math.max(bitmap.width, bitmap.height));
      const canvas = new OffscreenCanvas(
        Math.max(1, Math.round(bitmap.width * scale)),
        Math.max(1, Math.round(bitmap.height * scale)),
      );
      const context = canvas.getContext("2d");
      if (!context) return null;
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const thumbnail = await canvas.convertToBlob({ type: "image/webp", quality: .8 });
      const data = new Uint8Array(await thumbnail.arrayBuffer());
      let binary = "";
      for (const byte of data) binary += String.fromCharCode(byte);
      return `data:${thumbnail.type};base64,${btoa(binary)}`;
    } finally {
      bitmap.close();
    }
  } catch {
    return null;
  }
}

export async function readArchiveImages(
  archive: ZipReader<Blob>, table: string, column: number, paths: string[],
): Promise<ImagePreview | undefined> {
  if (column < 0 || !paths.some(Boolean)) return;
  const tablePath = relativeImagePath(table);
  const directory = tablePath.slice(0, tablePath.lastIndexOf("/") + 1);
  const indexes = new Map<string, number>();
  const thumbnails: ImagePreview["thumbnails"] = [];
  const rowThumbnails = paths.map((path) => {
    if (!path) return null;
    const relative = relativeImagePath(path);
    const key = relative ? directory + relative : "";
    const existing = indexes.get(key);
    if (existing !== undefined) return existing;
    const index = thumbnails.push(null) - 1;
    indexes.set(key, index);
    return index;
  });

  const pending = new Map([...indexes].filter(([path]) => imageExtensions.test(path)));
  if (tablePath && pending.size) {
    for await (const entry of archive.getEntriesGenerator()) {
      if (entry.directory) continue;
      const path = relativeImagePath(entry.filename);
      const index = pending.get(path);
      if (index === undefined) continue;
      pending.delete(path);
      thumbnails[index] = await makeThumbnail(entry);
      if (!pending.size) break;
    }
  }
  return { column, rowThumbnails, thumbnails };
}
