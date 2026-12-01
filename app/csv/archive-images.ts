import type { FileEntry, ZipReader } from "@zip.js/zip.js";
import { IMAGE_FINGERPRINT_SIZE, type ImageMetadata, type ImagePreview } from "./preview";

const imageExtensions = /\.(png|jpe?g|webp)$/i;
const maxImageBytes = 8 * 1024 * 1024;
const thumbnailSize = 96;

function relativeImagePath(path: string) {
  const normalized = path.replaceAll("\\", "/");
  if (normalized.startsWith("/") || /^[a-z][a-z\d+.-]*:/i.test(normalized)) return "";
  const parts = normalized.split("/").filter((part) => part && part !== ".");
  return parts.includes("..") ? "" : parts.join("/");
}

function imageFingerprint(source: CanvasImageSource) {
  const size = IMAGE_FINGERPRINT_SIZE;
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, size, size);
  context.drawImage(source, 0, 0, size, size);
  const rgba = context.getImageData(0, 0, size, size).data;
  let rgb = "";
  for (let i = 0; i < rgba.length; i += 4) rgb += String.fromCharCode(rgba[i], rgba[i + 1], rgba[i + 2]);
  return btoa(rgb);
}

export async function makeImagePreview(source: CanvasImageSource, width: number, height: number) {
  const scale = Math.min(1, thumbnailSize / Math.max(width, height));
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const thumbnail = await canvas.convertToBlob({ type: "image/webp", quality: .8 });
  const data = new Uint8Array(await thumbnail.arrayBuffer());
  let binary = "";
  for (const byte of data) binary += String.fromCharCode(byte);
  const metadata: ImageMetadata = { width, height };
  try {
    metadata.fingerprint = imageFingerprint(source);
  } catch {
    // Keep the thumbnail and dimensions if pixel reads are unavailable.
  }
  return { thumbnail: `data:${thumbnail.type};base64,${btoa(binary)}`, metadata };
}

async function makeThumbnail(entry: FileEntry): Promise<{ thumbnail: string; metadata: ImageMetadata } | null> {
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
      return await makeImagePreview(bitmap, bitmap.width, bitmap.height);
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
  const metadata: (ImageMetadata | null)[] = [];
  const rowThumbnails = paths.map((path) => {
    if (!path) return null;
    const relative = relativeImagePath(path);
    const key = relative ? directory + relative : "";
    const existing = indexes.get(key);
    if (existing !== undefined) return existing;
    const index = thumbnails.push(null) - 1;
    metadata.push(null);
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
      const image = await makeThumbnail(entry);
      if (image) {
        thumbnails[index] = image.thumbnail;
        metadata[index] = image.metadata;
      }
      if (!pending.size) break;
    }
  }
  return { column, rowThumbnails, thumbnails, metadata };
}
