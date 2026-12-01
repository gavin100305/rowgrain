import type { CsvPreview } from "../csv/preview";

export const chartKinds = ["missing", "makeup", "histogram", "frequency", "timeline", "completeness", "coverage", "row-checks", "schema", "funnel", "scatter", "radar"] as const;
export type ChartKind = typeof chartKinds[number];
export type BarValue = { label: string; count: number; column?: number; rows?: number[] };
export const chartTitles: Record<ChartKind, string> = {
  completeness: "Cell completeness", coverage: "Coverage by column", "row-checks": "Row structure", schema: "Column types",
  missing: "Missing values by column", makeup: "Column makeup", histogram: "Numeric distribution",
  frequency: "Most frequent values", timeline: "Records over time", funnel: "Stage conversion",
  scatter: "Numeric relationships", radar: "Metric profiles",
};

const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

function numberFrom(value: string | undefined) {
  const text = value?.trim();
  if (!text || !decimal.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

const format = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 6 });
const countText = (value: number) => value.toLocaleString();
const pct = (count: number, total: number) => {
  const ratio = total ? count / total : 0;
  if (ratio > 0 && ratio < .001) return "<0.1%";
  if (ratio > .999 && ratio < 1) return ">99.9%";
  return new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 }).format(ratio);
};

export function inspectColumn(dataset: CsvPreview, index: number) {
  const column = dataset.columns[index];
  const missing: BarValue[] = dataset.columns
    .map(({ name, present }, index) => ({ label: name, index, count: dataset.rowCount - present }))
    .filter(({ count }) => count > 0).sort((a, b) => b.count - a.count).slice(0, 8)
    .map(({ label, index, count }) => ({ label: `${index + 1}. ${label}`, count, column: index }));
  const absent = dataset.rowCount - column.present;
  const makeup = [...Object.entries(column.types), ["Missing", absent] as const]
    .filter(([, value]) => value > 0).map(([label, value]) => ({ label, value }));

  const samples = dataset.rows.map((row) => row[index]?.trim());
  const values = samples.filter((value): value is string => !!value);
  const numbers = samples.map(numberFrom);
  const numeric = numbers.filter((value) => value !== null).sort((a, b) => a - b);
  const numericColumn = (column.types.number ?? 0) > 0;
  const min = numeric[0];
  const max = numeric[numeric.length - 1];
  const bins = !numericColumn || numeric.length < 2 ? 0 : min === max ? 1 : Math.min(7, Math.ceil(Math.sqrt(numeric.length)));
  const edges = Array.from({ length: bins + 1 }, (_, step) => bins ? min * (1 - step / bins) + max * (step / bins) : 0);
  const histogram: BarValue[] = Array.from({ length: bins }, (_, i) => {
    const rows = numbers.flatMap((number, row) =>
      number !== null && number >= edges[i] && (i === bins - 1 ? number <= edges[i + 1] : number < edges[i + 1]) ? [row] : []);
    return { label: bins === 1 ? format.format(min) : `${format.format(edges[i])} – ${format.format(edges[i + 1])}`, count: rows.length, rows };
  });
  const frequencies = new Map<string, number[]>();
  const dates = new Map<string, number[]>();
  samples.forEach((value, row) => {
    if (!value) return;
    const matching = frequencies.get(value) ?? [];
    matching.push(row);
    frequencies.set(value, matching);
    if (/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value) && Number.isFinite(Date.parse(value))) {
      const date = value.slice(0, 10);
      const dated = dates.get(date) ?? [];
      dated.push(row);
      dates.set(date, dated);
    }
  });
  const frequency: BarValue[] = [...frequencies].sort((a, b) => b[1].length - a[1].length).slice(0, 7)
    .map(([label, rows]) => ({ label, count: rows.length, rows }));
  const timeline = [...dates].sort(([a], [b]) => a.localeCompare(b))
    .map(([label, rows]) => ({ label, time: Date.parse(label), rows }));
  const middle = Math.floor(numeric.length / 2);
  const median = numeric.length % 2 === 1 ? numeric[middle]
    : numeric[middle - 1] === numeric[middle] ? numeric[middle]
      : numeric[middle - 1] / 2 + numeric[middle] / 2;
  const facts = [
    { id: "coverage", text: dataset.rowCount ? `${countText(absent)} of ${countText(dataset.rowCount)} rows (${pct(absent, dataset.rowCount)}) have no value for ${column.name}.` : "The dataset contains headers but no data rows." },
    ...(Object.keys(column.types).length > 1 ? [{ id: "mixed", text: `${column.name} contains ${Object.keys(column.types).length} inferred types. Check how values are parsed before doing calculations.` }] : []),
    ...(column.min !== undefined && column.max !== undefined ? [{ id: "range", text: column.min === column.max
      ? `Every numeric value in ${column.name} is ${format.format(column.min)}.`
      : `Across the full column, numeric values range from ${format.format(column.min)} to ${format.format(column.max)}.` }] : []),
    ...(histogram.length ? [{ id: "median", text: `The median of the ${countText(numeric.length)} numeric preview values is ${format.format(median)}.` }] : []),
    ...(frequency.length && !numericColumn ? [{ id: "frequency", text: `${frequency[0].label} is the most frequent displayed value in the preview, appearing ${countText(frequency[0].count)} times (${pct(frequency[0].count, values.length)} of filled preview values).` }] : []),
    ...(timeline.length > 1 ? [{ id: "timeline", text: `The preview contains dates on ${countText(timeline.length)} different days.` }] : []),
    ...(missing.length ? [{ id: "missing", text: `Column ${missing[0].label} has the most missing entries: ${countText(missing[0].count)} rows (${pct(missing[0].count, dataset.rowCount)}).` }] : []),
    ...(dataset.duplicateRows ? [{ id: "duplicates", text: `${countText(dataset.duplicateRows)} rows exactly repeat an earlier row.` }] : []),
    ...(dataset.unevenRows ? [{ id: "uneven", text: `${countText(dataset.unevenRows)} rows have a different field count than the header.` }] : []),
  ];
  return { missing, makeup, histogram, frequency, timeline, facts };
}

const dayMs = 86_400_000;

export function dateBuckets(dates: { time: number; rows: number[] }[]) {
  const start = dates[0].time;
  const days = (dates[dates.length - 1].time - start) / dayMs + 1;
  const step = Math.ceil(days / 24);
  const buckets = Array.from({ length: Math.ceil(days / step) }, (_, index) => {
    const first = start + index * step * dayMs;
    const last = Math.min(start + (days - 1) * dayMs, first + (step - 1) * dayMs);
    const date = (time: number) => new Date(time).toISOString().slice(0, 10);
    return { label: date(first), range: first === last ? date(first) : `${date(first)} – ${date(last)}`, rows: [] as number[] };
  });
  for (const date of dates) buckets[Math.floor((date.time - start) / dayMs / step)].rows.push(...date.rows);
  return { buckets: buckets.map((bucket) => ({ ...bucket, count: bucket.rows.length })), step };
}

function funnelStages(dataset: CsvPreview) {
  if (dataset.rows.length !== dataset.rowCount || dataset.rowCount < 3 || dataset.rowCount > 8) return [];
  const names = dataset.headers.map((name) => name.toLowerCase().trim().replace(/[_-]+/g, " ").replace(/\s+/g, " "));
  const stage = names.findIndex((name) => /^(stage|funnel stage|pipeline stage|step|funnel step|conversion stage)$/.test(name));
  const count = names.findIndex((name) => /^(count|stage count|volume|users|customers|visitors|leads|conversions|participants)$/.test(name));
  const order = names.findIndex((name) => /^(order|stage order|step order|stage number|step number|sequence)$/.test(name));
  if (stage < 0 || count < 0) return [];
  const stages = dataset.rows.map((row, index) => ({
    label: row[stage]?.trim(),
    count: numberFrom(row[count]),
    order: order < 0 ? index : numberFrom(row[order]),
  }));
  if (!stages.every((item): item is { label: string; count: number; order: number } =>
    !!item.label && item.count !== null && Number.isSafeInteger(item.count) && item.count >= 0 &&
    item.order !== null && Number.isSafeInteger(item.order))) return [];
  if (new Set(stages.map(({ label }) => label.toLowerCase())).size !== stages.length ||
      new Set(stages.map((item) => item.order)).size !== stages.length) return [];
  stages.sort((a, b) => a.order - b.order);
  if (stages[0].count === 0 || stages.some((item, index) => index > 0 && item.count > stages[index - 1].count)) return [];
  return stages;
}

type NumericMetric = { label: string; values: (number | null)[] };

function findScatter(metrics: NumericMetric[]) {
  for (const [index, x] of metrics.entries()) {
    for (const y of metrics.slice(index + 1)) {
      const points = x.values.flatMap((value, row) => {
        const other = y.values[row];
        return value === null || other === null ? [] : [{ row: row + 1, x: value, y: other }];
      });
      if (points.length >= 3 && new Set(points.map((point) => point.x)).size > 1 &&
          new Set(points.map((point) => point.y)).size > 1) {
        return { xLabel: x.label, yLabel: y.label, points };
      }
    }
  }
  return null;
}

function findRadar(dataset: CsvPreview, metrics: NumericMetric[]) {
  if (dataset.rowCount !== dataset.rows.length || dataset.rowCount < 2 || dataset.rowCount > 5) return null;
  const axes = metrics.filter(({ values }) => values.every((value) => value !== null));
  if (axes.length < 3 || axes.length > 6) return null;

  const labels = dataset.columns
    .flatMap(({ types, present }, index) => index < dataset.headers.length &&
      types.text === dataset.rowCount && present === dataset.rowCount
      ? [dataset.rows.map((row) => row[index]?.trim() ?? "")] : [])
    .find((names) => names.every(Boolean) && new Set(names.map((name) => name.toLowerCase())).size === names.length);
  if (!labels) return null;

  const radarMetrics = axes.map(({ label }, index) => ({ key: String(index), label }));
  const profiles = labels.map((label, row) => ({
    label,
    values: axes.map(({ values }) => values[row]!),
  }));
  return { metrics: radarMetrics, profiles };
}

export function inspectDataset(dataset: CsvPreview) {
  const { rows, columns, rowCount, duplicateRows, unevenRows } = dataset;
  const previewColumns = columns.slice(0, dataset.headers.length).map((column, index) => {
    const values = rows.map((row) => row[index]?.trim()).filter((value): value is string => !!value);
    return { column, index, distinct: new Set(values).size, numeric: values.filter((value) => numberFrom(value) !== null).length };
  });
  const numeric = previewColumns.filter(({ numeric, distinct }) => numeric >= 2 && distinct > 1);
  const numericLead = numeric.find(({ column, distinct }) => distinct > 2 && !/\bid\b|_id$/i.test(column.name)) ?? numeric[0];
  const categoryLead = previewColumns.find(({ column, distinct }) =>
    distinct >= 2 && distinct <= 12 && (column.types.text || column.types.boolean))
    ?? previewColumns.find(({ distinct }) => distinct >= 2 && distinct <= 8);
  const dateLead = previewColumns.find(({ column, distinct }) => column.types.date && distinct > 1);
  const nameCounts = new Map<string, number>();
  for (const { name } of columns) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  const metrics = numeric.flatMap(({ column, index }) => {
    if (Object.keys(column.types).some((type) => type !== "number") ||
        /(^|[\s_-])(?:id|index|stage order|step order)($|[\s_-])/i.test(column.name.replace(/[_-]+/g, " "))) return [];
    const label = nameCounts.get(column.name) === 1 ? column.name : `${index + 1}. ${column.name}`;
    const values = rows.map((row) => numberFrom(row[index]));
    return new Set(values.filter((value) => value !== null)).size > 1 ? [{ label, values }] : [];
  });
  const scatter = findScatter(metrics);
  const radar = findRadar(dataset, metrics);
  const incomplete = columns
    .flatMap(({ name, present }, index) => present === rowCount ? [] : [{
      label: nameCounts.get(name) === 1 ? name : `${index + 1}. ${name}`,
      count: present / rowCount * 100,
      column: index,
    }])
    .sort((a, b) => a.count - b.count);
  const complete = columns.length - incomplete.length;
  const coverage: BarValue[] = incomplete.length ? incomplete.slice(0, 4) : [{ label: "All columns", count: 100 }];
  const completeLabel = `${countText(complete)} ${complete === 1 ? "column is" : "columns are"} fully filled.`;
  const coverageDescription = !incomplete.length ? completeLabel
    : incomplete.length > coverage.length
      ? `Showing the ${coverage.length} least complete of ${countText(incomplete.length)} incomplete columns. ${completeLabel}`
      : `Share of filled rows in each incomplete column. ${completeLabel}`;

  const cells = rowCount * columns.length;
  const filled = columns.reduce((sum, { present }) => sum + present, 0);
  const missingCells = cells - filled;
  const types = new Map<string, number>();
  for (const column of columns) {
    const keys = Object.keys(column.types);
    const name = keys.length > 1 ? "Mixed" : keys[0] ?? "Empty";
    types.set(name, (types.get(name) ?? 0) + 1);
  }
  const schema = [...types].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  const fallback = inspectColumn(dataset, numericLead?.index ?? categoryLead?.index ?? dateLead?.index ?? 0);
  const category = categoryLead ? inspectColumn(dataset, categoryLead.index) : null;
  const dates = dateLead ? inspectColumn(dataset, dateLead.index) : null;
  const makeupIndex = categoryLead?.index ?? numericLead?.index ?? dateLead?.index ?? 0;
  const makeup = category ?? (makeupIndex === (numericLead?.index ?? 0) ? fallback : inspectColumn(dataset, makeupIndex));
  const funnel = funnelStages(dataset);
  const facts = [
    { id: "dimensions", text: `The dataset contains ${countText(rowCount)} rows and ${countText(columns.length)} columns.` },
    ...(cells ? [{ id: "filled", text: `${countText(filled)} of ${countText(cells)} cells (${pct(filled, cells)}) contain a value.` }] : []),
    ...(types.get("Mixed") ? [{ id: "mixed", text: `${countText(types.get("Mixed") ?? 0)} columns contain more than one inferred type.` }] : []),
    ...fallback.facts.filter(({ id }) => ["missing", "duplicates", "uneven", "median"].includes(id)),
    ...(category?.facts.filter(({ id }) => id === "frequency") ?? []),
    ...(dates?.facts.filter(({ id }) => id === "timeline") ?? []),
    ...(funnel.length ? [{ id: "funnel", text: `${pct(funnel[funnel.length - 1].count, funnel[0].count)} of the starting count remains at the final stage.` }] : []),
  ];

  const cards: { kind: ChartKind; report: ReturnType<typeof inspectColumn>; description: string; full: boolean; detailRows?: typeof coverage; scatter?: NonNullable<typeof scatter>; radar?: NonNullable<typeof radar> }[] = [];
  if (rowCount) {
    cards.push(
      { kind: "completeness", report: { ...fallback, makeup: [{ label: "Filled", value: filled }, { label: "Missing", value: missingCells }].filter(({ value }) => value > 0) }, description: "Filled and blank cells across every column", full: true },
      { kind: "coverage", report: { ...fallback, missing: coverage }, description: coverageDescription, full: true, detailRows: incomplete.length ? incomplete : coverage },
      { kind: "row-checks", report: { ...fallback, missing: [{ label: "Duplicates", count: duplicateRows }, { label: "Uneven rows", count: unevenRows }] }, description: "Exact duplicates and rows with a different field count. A row can count in both.", full: true },
    );
  }
  cards.push({ kind: "schema", report: { ...fallback, makeup: schema }, description: "Columns grouped by inferred type, including mixed and empty columns", full: true });
  if (fallback.missing.length) cards.push({ kind: "missing", report: fallback, description: "Up to eight columns with the most missing values", full: true });
  if (numericLead && fallback.histogram.length) cards.push({ kind: "histogram", report: fallback, description: `${numericLead.column.name} · numeric values grouped into bins`, full: false });
  if (categoryLead && category?.frequency.length) cards.push({ kind: "frequency", report: category, description: `${categoryLead.column.name} · up to seven displayed values`, full: false });
  if (dateLead && dates && dates.timeline.length > 1) cards.push({ kind: "timeline", report: dates, description: `${dateLead.column.name} · records grouped into equal time intervals`, full: false });
  if (makeup.makeup.length) cards.push({ kind: "makeup", report: makeup, description: `${columns[makeupIndex].name} · inferred types and blanks`, full: true });

  if (funnel.length) cards.push({ kind: "funnel", report: fallback, description: "Compare stage counts in their original sequence or explicit stage order.", full: true, detailRows: funnel });

  if (scatter) cards.push({ kind: "scatter", report: fallback, scatter, description: `${scatter.xLabel} (X) and ${scatter.yLabel} (Y) · ${scatter.points.length} paired rows`, full: rows.length === rowCount });
  if (radar) cards.push({ kind: "radar", report: fallback, radar, description: "Compare labeled rows. Each axis runs from the lowest to the highest observed value for that metric.", full: true });

  return {
    cards,
    facts,
    summary: {
      rows: rowCount,
      columns: columns.length,
      numeric: columns.filter(({ types }) => types.number).length,
      missing: missingCells,
      mixed: types.get("Mixed") ?? 0,
      duplicates: duplicateRows,
      uneven: unevenRows,
      distinctPreview: categoryLead?.distinct ?? 0,
      sampleRows: rows.length,
      numericSample: numericLead?.numeric ?? 0,
      observedDates: dates?.timeline.length ?? 0,
    },
  };
}
