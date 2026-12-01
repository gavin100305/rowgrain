import type { ImagePreview } from "../csv/preview";

// Screen for similar color and structure without requiring equal pixel dimensions.
function visuallySimilar(a: string, b: string) {
  const maxSquaredError = a.length * 12 ** 2;
  let error = 0;
  for (let i = 0; i < a.length; i++) {
    error += (a.charCodeAt(i) - b.charCodeAt(i)) ** 2;
    if (error > maxSquaredError) return false;
  }
  return true;
}

function aspectRatio(width: number, height: number) {
  let a = width;
  let b = height;
  while (b) [a, b] = [b, a % b];
  return `${width / a}:${height / a}`;
}

function distribution(values: string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function summarizeImages(images: ImagePreview) {
  const sizes: string[] = [];
  const ratios: string[] = [];
  const rowsByFile = new Map<number, number[]>();
  images.rowThumbnails.forEach((file, row) => {
    if (file === null || !images.thumbnails[file]) return;
    const rows = rowsByFile.get(file) ?? [];
    rows.push(row + 1);
    rowsByFile.set(file, rows);
    const metadata = images.metadata?.[file];
    if (metadata) {
      sizes.push(`${metadata.width} × ${metadata.height}`);
      ratios.push(aspectRatio(metadata.width, metadata.height));
    }
  });

  const files = [...rowsByFile].map(([file, rows]) => {
    const metadata = images.metadata?.[file];
    return {
      rows,
      ratio: metadata && metadata.width / metadata.height,
      rgb: metadata?.fingerprint && atob(metadata.fingerprint),
    };
  });
  const parent = files.map((_, i) => i);
  function root(i: number) {
    while (parent[i] !== i) i = parent[i];
    return i;
  }
  for (const [i, a] of files.entries()) {
    if (!a.rgb || !a.ratio) continue;
    for (let j = i + 1; j < files.length; j++) {
      const b = files[j];
      if (b.rgb && b.ratio && Math.max(a.ratio, b.ratio) <= Math.min(a.ratio, b.ratio) * 1.05 &&
        visuallySimilar(a.rgb, b.rgb)) parent[root(j)] = root(i);
    }
  }

  const groups = new Map<number, { rows: number[]; files: number }>();
  files.forEach(({ rows }, index) => {
    const key = root(index);
    const group = groups.get(key) ?? { rows: [], files: 0 };
    group.rows.push(...rows);
    group.files++;
    groups.set(key, group);
  });
  const duplicates = [...groups.values()].filter(({ rows }) => rows.length > 1)
    .map(({ rows, files }) => ({ rows: rows.sort((a, b) => a - b), files }))
    .sort((a, b) => a.rows[0] - b.rows[0]);
  return { sizes: distribution(sizes), ratios: distribution(ratios), inspected: sizes.length, duplicates };
}

function ImageDistribution({ title, values, total }: { title: string; values: [string, number][]; total: number }) {
  return (
    <section className="image-quality-card">
      <h3>{title}</h3>
      <ul>
        {values.map(([label, count]) => (
          <li key={label}>
            <span>{label}</span><strong>{count} {count === 1 ? "row" : "rows"}</strong>
            <span className="image-quality-track" aria-hidden="true"><span style={{ width: `${count / total * 100}%` }} /></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ImageQuality({ images, open }: { images: ImagePreview; open: boolean }) {
  const { sizes, ratios, inspected, duplicates } = summarizeImages(images);
  const available = images.rowThumbnails.filter((file) => file !== null && images.thumbnails[file]).length;
  return (
    <details className="image-quality" open={open}>
      <summary>Image quality <span>{inspected} {inspected === 1 ? "image measured" : "images measured"} in the row sample</span></summary>
      <div className="image-quality-grid">
        {inspected > 0 && <>
          <ImageDistribution title="Original dimensions (px)" values={sizes} total={inspected} />
          <ImageDistribution title="Aspect ratios" values={ratios} total={inspected} />
        </>}
        {available === 0 && <p>No images could be opened in this row sample.</p>}
        {inspected < available && <p>Reimport the ZIP to measure the original images in this saved preview.</p>}
        {(inspected > 0 || duplicates.length > 0) && (
          <section className="image-quality-card image-quality-duplicates">
            <h3>Possible duplicates</h3>
            <p>Groups are based on shared files or close visual matches. Review them before removing rows.</p>
            {duplicates.length ? <ul>
              {duplicates.map(({ rows, files }) => (
                <li key={rows[0]}>
                  <strong>{files === 1 ? "Same file" : "Visual match"}</strong>
                  <span>Rows {rows.join(", ")}</span>
                </li>
              ))}
            </ul> : <p>No groups found in the measured sample.</p>}
          </section>
        )}
      </div>
    </details>
  );
}
