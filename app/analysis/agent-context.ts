import type { CsvPreview } from "../csv/preview";
import { chartTitles, dateBuckets, inspectDataset } from "./chart-data";
import { summarizeImages } from "./image-quality";

function modelProfiles(profiles: string[]) {
  const encoder = new TextEncoder();
  const selected: string[] = [];
  let bytes = 0;
  for (const profile of profiles) {
    const line = profile.slice(0, 800);
    bytes += encoder.encode(JSON.stringify(line)).length + 1;
    if (bytes > 36 * 1024) break;
    selected.push(line);
  }
  return selected;
}

export function buildAgentContext(dataset: CsvPreview) {
  const { cards, facts, summary } = inspectDataset(dataset);
  const overview = [
    `${dataset.rowCount} rows, ${dataset.columnCount} columns.`,
    `${summary.missing} blank cells, ${summary.duplicates} repeated rows after the first occurrence, ${summary.uneven} rows with fields that differ from the header count.`,
    `${summary.mixed} mixed-type columns, ${summary.numeric} columns with observed numeric values.`,
    `Row preview covers the first ${dataset.rows.length} rows and up to the first ${dataset.headers.length} columns, in file order. This is a prefix, not a random sample.`,
  ];
  const profiles = dataset.columns.map(({ name, present, types, min, max }, index) => {
    const counts = Object.entries(types).map(([type, count]) => `${type} ${count}`).join(", ") || "none";
    return `${index + 1}. ${JSON.stringify(name)} · ${present} filled · ${dataset.rowCount - present} blank · inferred types ${counts}` +
      (min !== undefined && max !== undefined ? ` · observed numeric range ${min} to ${max}` : "");
  });
  const previewFacts = new Set(["median", "frequency", "timeline"]);
  const findings = facts.filter(({ id }) => id !== "dimensions").map(({ id, text }) => ({
    id, text: `[${previewFacts.has(id) ? "Row preview" : "Full dataset"}] ${text}`,
  }));
  const chartDescriptions = cards.map(({ kind, full, description }) =>
    `[${full ? "Full dataset" : "Row preview"}] ${chartTitles[kind]} — ${description}`);
  const chartEvidence = cards.map(({ kind, report, detailRows, scatter, radar }, index) => {
    let values: { label: string; count: number }[] = [];
    switch (kind) {
      case "coverage":
      case "row-checks":
      case "missing":
      case "histogram":
      case "frequency":
        values = kind === "coverage" || kind === "row-checks" ? report.missing : report[kind];
        break;
      case "completeness":
      case "makeup":
      case "schema":
        values = report.makeup.map(({ label, value }) => ({ label, count: value }));
        break;
      case "timeline":
        values = dateBuckets(report.timeline).buckets.map(({ range, count }) => ({ label: range, count }));
        break;
      case "funnel":
        values = detailRows ?? [];
        break;
    }
    const description = chartDescriptions[index];
    const counts = values.map(({ label, count }) =>
      `  - ${JSON.stringify(label)} — ${kind === "coverage" ? Number(count.toFixed(2)) + "%" : count}`);
    // Category and stage names can be cell values. Keep those names in the local prompt only.
    const remoteCounts = kind === "frequency" || kind === "funnel"
      ? values.map(({ count }, i) => `${kind === "frequency" ? "Category" : "Stage"} ${i + 1} — ${count}`)
      : counts;
    const rowEvidence = scatter?.points.map(({ row, x, y }) => `  - Row ${row} — X ${x} · Y ${y}`) ??
      radar?.profiles.map(({ label, values }) => `  - ${JSON.stringify(label)} — ${values.map((value, i) => `${JSON.stringify(radar.metrics[i].label)} ${value}`).join(" · ")}`) ?? [];
    return {
      local: [description, ...counts, ...rowEvidence].join("\n"),
      remote: [description, ...remoteCounts].join("\n").slice(0, 1100),
    };
  });
  const images: string[] = [];
  if (dataset.images) {
    const { rowThumbnails, thumbnails } = dataset.images;
    const available = rowThumbnails.filter((index) => index !== null && thumbnails[index]).length;
    const blank = rowThumbnails.filter((index) => index === null).length;
    const quality = summarizeImages(dataset.images);
    images.push(`${rowThumbnails.length} sampled rows checked · readable images ${available} · unavailable images ${rowThumbnails.length - available - blank} · blank paths ${blank}.`);
    if (quality.inspected) {
      images.push(`${quality.inspected} measured images. Original dimensions (px) by sampled row count — ${quality.sizes.map(([size, count]) => `${size} (${count})`).join(", ")}.`);
      images.push(`Aspect ratios by sampled row count — ${quality.ratios.map(([ratio, count]) => `${ratio} (${count})`).join(", ")}.`);
    }
    images.push(`${quality.duplicates.length} possible duplicate groups in the row preview. These are review candidates.`);
    for (const group of quality.duplicates) {
      images.push(`${group.files === 1 ? "Shared file" : "Visual match candidate"} — sampled rows ${group.rows.join(", ")}.`);
    }
  }

  const bullets = (items: string[]) => items.map((item) => `- ${item}`).join("\n");
  const evidence = [
    "### Dataset and scope\n" + bullets([`Dataset ${JSON.stringify(dataset.name)}`, ...overview]),
    "### Complete column profiles\nTypes are inferred from cell values. Blank includes empty and whitespace-only cells.\n" + profiles.join("\n"),
    findings.length && "### Measured findings\n" + bullets(findings.map(({ text }) => text)),
    chartEvidence.length && "### Available analysis views\n" + bullets(chartEvidence.map(({ local }) => local)),
    images.length && "### Image quality · row preview\n" + bullets(images),
  ].filter(Boolean).join("\n\n");

  return {
    evidence,
    // The model gets a bounded summary. The complete measured reference stays local.
    summary: {
      overview, profiles: modelProfiles(profiles),
      charts: chartEvidence.map(({ remote }) => remote),
      findings: findings.filter(({ id }) => id !== "frequency").map(({ text }) => text.slice(0, 600)),
      images,
    },
  };
}
