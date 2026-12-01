"use client";

import { MotionConfig, useReducedMotion } from "motion/react";
import { scaleLinear } from "d3-scale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type CSSProperties, useEffect, useId, useMemo, useRef, useState } from "react";
import { Bar } from "../bklit/bar";
import { BarChart } from "../bklit/bar-chart";
import { BarXAxis } from "../bklit/bar-x-axis";
import { FunnelChart } from "../bklit/funnel-chart";
import { NumericScatter, unitPosition } from "../bklit/numeric-scatter";
import { RadarChart } from "../bklit/radar-chart";
import { RadarArea } from "../bklit/radar-area";
import { RadarAxis } from "../bklit/radar-axis";
import { RadarGrid } from "../bklit/radar-grid";
import { RadarLabels } from "../bklit/radar-labels";
import { AreaSparkline } from "../bklit/sparkline";
import { Grid } from "../bklit/grid";
import { ChartNumber } from "../bklit/chart-number";
import { useElementSize } from "../bklit/chart-parent-size";
import { PieChart } from "../bklit/pie-chart";
import { PieSlice } from "../bklit/pie-slice";
import type { CsvPreview } from "../csv/preview";
import { chartTitles, dateBuckets, inspectDataset, type BarValue, type ChartKind } from "./chart-data";
import type { ImageSelection } from "./image-gallery";

type Report = ReturnType<typeof inspectDataset>;
type Card = Report["cards"][number];
type Plan = { charts: ChartKind[]; facts: string[] };
type OpenImages = (selection: ImageSelection) => void;

const inks = ["var(--viz-teal)", "var(--viz-violet)", "var(--viz-amber)", "var(--viz-pink)", "var(--viz-coral)", "var(--viz-blue)"];
const compositionPalette = { completeness: 0, schema: 1, makeup: 2 } as const;
const chartLayout: Record<ChartKind, "bar" | "funnel" | "line" | "scatter" | "compact"> = {
  coverage: "bar", "row-checks": "bar", missing: "bar", histogram: "bar", frequency: "bar",
  funnel: "funnel", timeline: "line", scatter: "scatter",
  radar: "compact", completeness: "compact", schema: "compact", makeup: "compact",
};
const plotOrder = ["bar", "funnel", "line", "scatter", "compact"];

const formatPercent = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });

function PlotGradient({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0%" y1="100%" x2="0%" y2="0%">
      <stop stopColor="var(--plot-ink)" />
      <stop offset="100%" stopColor="var(--plot-bright)" />
    </linearGradient>
  );
}

function CompositionPlot({ kind, report }: Card & { kind: keyof typeof compositionPalette }) {
  const reduce = useReducedMotion();
  const [hovered, setHovered] = useState<number | null>(null);
  const [selection, setSelection] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const active = hovered ?? focused ?? selection;
  const dial = useRef<HTMLDivElement>(null);
  const { width } = useElementSize(dial);
  const slices = report.makeup.map((item, i) => ({
    ...item,
    color: item.label === "Missing" ? inks[4] : inks[(compositionPalette[kind] + i) % inks.length],
  }));
  const total = slices.reduce((sum, item) => sum + item.value, 0);
  const selected = active === null ? undefined : slices[active];
  const filled = slices.find((item) => item.label === "Filled")?.value ?? 0;
  const percent = !!selected || kind === "completeness";
  const center = percent ? (selected?.value ?? filled) / total * 100 : total;
  const caption = selected?.label ?? (kind === "completeness" ? "filled" : kind === "schema" ? "columns" : "rows");
  return (
    <div className="eda-donut">
      <MotionConfig reducedMotion="user">
        <div className="eda-donut-chart" ref={dial}>
          <PieChart className="eda-donut-art" data={slices} innerRadius={width * .265} padAngle={.055} cornerRadius={5}
            hoverOffset={Math.min(11, width * .06)} hoveredIndex={active} onHoverChange={setHovered}>
            {slices.map(({ label }, index) => <PieSlice key={label} index={index} animate={false} showGlow hoverEffect={reduce ? "none" : "translate"} />)}
          </PieChart>
          <div className="eda-donut-center" aria-hidden="true"><ChartNumber key={String(percent)} value={center} percent={percent} fractional={percent} /><span>{caption}</span></div>
        </div>
      </MotionConfig>
      <ul>
        {slices.map(({ label, value, color }, index) => (
          <li key={label}>
            <button type="button" aria-pressed={selection === index} data-active={active === index} style={{ "--slice-ink": color } as CSSProperties}
              onPointerEnter={(event) => { if (event.pointerType !== "touch") setHovered(index); }}
              onPointerLeave={() => setHovered(null)}
              onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) setFocused(index); }}
              onBlur={() => setFocused(null)}
              onClick={() => setSelection((previous) => previous === index ? null : index)}>
              <span className="eda-donut-swatch" style={{ background: color }} aria-hidden="true" />
              <span>{label}</span><strong>{value.toLocaleString()}</strong>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TimelinePlot({ report, onOpenImages }: Card & { onOpenImages?: OpenImages }) {
  const { buckets, step, peakIndex, maximum, ticks } = useMemo(() => {
    const { buckets, step } = dateBuckets(report.timeline);
    const peakIndex = buckets.reduce((highest, bucket, index) => bucket.count > buckets[highest].count ? index : highest, 0);
    const peakCount = buckets[peakIndex].count;
    const scale = scaleLinear().domain([0, peakCount]).nice(Math.min(4, peakCount));
    return { buckets, step, peakIndex, maximum: scale.domain()[1], ticks: scale.ticks(Math.min(4, peakCount)) };
  }, [report.timeline]);
  const [hovered, setHovered] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const active = hovered ?? selected;
  const selectedIndex = selected ?? peakIndex;
  const point = buckets[active ?? peakIndex];

  return (
    <div className="eda-timeline">
      <div className="eda-timeline-header">
        <div className="eda-timeline-readout">
          <div><ChartNumber value={point.count} percent={false} /> <span>{point.count === 1 ? "record" : "records"}</span></div>
          <span>{active === null ? "Peak · " : ""}{point.range}</span>
        </div>
        <div className="eda-timeline-controls">
          <button type="button" aria-label="Previous time interval" disabled={selectedIndex === 0} onClick={() => setSelected(selectedIndex - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
          <button type="button" aria-label="Next time interval" disabled={selectedIndex === buckets.length - 1} onClick={() => setSelected(selectedIndex + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
        </div>
        <span className="sr-only" aria-live="polite">{selected !== null && `${buckets[selected].range}: ${buckets[selected].count.toLocaleString()} ${buckets[selected].count === 1 ? "record" : "records"}`}</span>
      </div>
      <div className="eda-timeline-chart">
        <div className="eda-timeline-scale" aria-hidden="true">
          {ticks.map((tick) => <span key={tick} style={{ bottom: `${tick / maximum * 100}%` }}>{tick.toLocaleString()}</span>)}
        </div>
        <AreaSparkline data={buckets} dataKey="count" height={230} padding={{ top: 12, bottom: 12, left: 0, right: 5 }} strokeWidth={3}
          color="var(--timeline-ink)" curve="monotone" yDomain={[0, maximum]} fillOpacity={.65} endDot crosshair="gradient"
          hoverIndex={active} onHoverChange={setHovered} onSelect={(index) => { setHovered(null); setSelected(index); }}
          animationDuration={600} inactiveOpacity={.77} springConfig={{ stiffness: 420, damping: 37 }}
          aria-label={step === 1 ? "Preview records per day" : `Preview records per ${step} days`} />
      </div>
      <div className="eda-timeline-dates"><span>{buckets[0].label}</span><span>{buckets.at(-1)?.label}</span></div>
      {onOpenImages && <button type="button" className="eda-gallery-link" onClick={() => {
        const bucket = buckets[selectedIndex];
        onOpenImages({ label: `Records over time · ${bucket.range}`, rows: bucket.rows });
      }}>View images for this interval</button>}
      <details className="eda-chart-values"><summary>View values</summary><dl>
        {buckets.map(({ label, range, count }) => <div key={label}><dt>{range}</dt><dd>{count.toLocaleString()}</dd></div>)}
      </dl></details>
    </div>
  );
}

function FunnelPlot({ detailRows = [] }: Card) {
  const reduce = useReducedMotion();
  const stages = detailRows.map(({ label, count }, index) => ({
    label, value: count, color: inks[index % inks.length],
  }));
  const start = stages[0]?.value;
  if (!start) return null;

  return (
    <div className="eda-funnel-plot">
      <MotionConfig reducedMotion="user">
        <FunnelChart data={stages} orientation="horizontal" className="eda-funnel-art"
          edges="straight" layers={3} gap={4} showPercentage={false} showLabels={false} showValues={false}
          staggerDelay={reduce ? 0 : .09} enterTransition={reduce ? { duration: 0 } : undefined} />
      </MotionConfig>
      <ol className="eda-funnel-stages">
        {stages.map(({ label, value, color }) => (
          <li key={label}><span className="eda-donut-swatch" style={{ background: color }} aria-hidden="true" />
            <span>{label}</span><strong>{value.toLocaleString()}</strong>
            <span className="eda-funnel-share">{formatPercent.format(value / start)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const profileNumber = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 17 });
const scientificProfileNumber = new Intl.NumberFormat(undefined, { notation: "scientific", maximumSignificantDigits: 17 });

function displayNumber(value: number) {
  const magnitude = Math.abs(value);
  return (magnitude >= 1e15 || (magnitude > 0 && magnitude < .001) ? scientificProfileNumber : profileNumber).format(value);
}

function ScatterPlot({ data, onOpenImages }: { data: NonNullable<Card["scatter"]>; onOpenImages?: OpenImages }) {
  const [active, setActive] = useState<number | null>(null);
  const point = data.points.find(({ row }) => row === active);
  const openRow = onOpenImages ? (row: number) => onOpenImages({ label: `Numeric relationships · Row ${row}`, rows: [row - 1] }) : undefined;
  return (
    <div className="eda-bar-plot">
      <div className="eda-line-readout">
        <span>Y · {data.yLabel}</span>
      </div>
      <NumericScatter points={data.points} color="var(--plot-ink)" active={active} onPointChange={setActive} onPointSelect={openRow} />
      <div className="eda-line-axis"><span>X · {data.xLabel}</span>
        {point && <strong>Row {point.row} · X {displayNumber(point.x)} · Y {displayNumber(point.y)}</strong>}
      </div>
      <details className="eda-chart-values"><summary>{openRow ? "View values and images" : "View values"}</summary><dl>
        {data.points.map(({ row, x, y }) => (
          <div key={row}><dt>{openRow
            ? <button type="button" className="eda-gallery-link" onClick={() => openRow(row)} aria-label={`View image for row ${row}`}>Row {row}</button>
            : `Row ${row}`}</dt><dd>X {displayNumber(x)} · Y {displayNumber(y)}</dd></div>
        ))}
      </dl></details>
    </div>
  );
}

function RadarPlot({ data }: { data: NonNullable<Card["radar"]> }) {
  const reduce = useReducedMotion();
  const ranges = data.metrics.map((_, index) => {
    const values = data.profiles.map((profile) => profile.values[index]);
    return [Math.min(...values), Math.max(...values)] as const;
  });
  const profiles = data.profiles.map(({ label, values }, index) => ({
    label,
    color: inks[index],
    values: Object.fromEntries(data.metrics.map(({ key }, axis) => [key, 100 * unitPosition(values[axis], ...ranges[axis])])),
  }));
  const metrics = data.metrics.map(({ key, label }) => ({
    key, label: label.length > 11 ? `${label.slice(0, 10)}…` : label,
  }));

  return (
    <div className="eda-bar-plot">
      <MotionConfig reducedMotion="user">
        <RadarChart className="eda-radar-art" data={profiles} metrics={metrics} margin={59} levels={4} animate={!reduce}>
          <RadarGrid showLabels={false} strokeOpacity={1} />
          <RadarAxis />
          <RadarLabels offset={10} fontSize={10} />
          {profiles.map(({ label }, index) => <RadarArea key={label} index={index} showGlow={false} />)}
        </RadarChart>
      </MotionConfig>
      <ul className="eda-radar-legend">
        {profiles.map(({ label, color }) => (
          <li key={label}><span className="eda-donut-swatch" style={{ background: color }} aria-hidden="true" />{label}</li>
        ))}
      </ul>
      <details className="eda-chart-values"><summary>View values</summary>
        {data.profiles.map(({ label, values }) => (
          <div className="eda-radar-values" key={label}>
            <strong>{label}</strong>
            <dl>{data.metrics.map((metric, index) => (
              <div key={metric.key}><dt>{metric.label}</dt><dd>{displayNumber(values[index])}</dd></div>
            ))}</dl>
          </div>
        ))}
      </details>
    </div>
  );
}

function ChartPlot({ card, dataset, onOpenImages }: { card: Card; dataset: CsvPreview; onOpenImages?: OpenImages }) {
  const { kind } = card;
  if (kind === "scatter") return card.scatter && <ScatterPlot data={card.scatter} onOpenImages={onOpenImages} />;
  if (kind === "radar") return card.radar && <RadarPlot data={card.radar} />;
  if (kind === "timeline") return <TimelinePlot {...card} onOpenImages={onOpenImages} />;
  if (kind === "funnel") return <FunnelPlot {...card} />;
  if (kind === "makeup" || kind === "schema" || kind === "completeness") return <CompositionPlot {...card} kind={kind} />;
  return <BarPlot {...card} kind={kind} dataset={dataset} onOpenImages={onOpenImages} />;
}

function BarPlot({ kind, report, detailRows, dataset, onOpenImages }: Card & {
  kind: Exclude<ChartKind, "makeup" | "schema" | "completeness" | "timeline" | "funnel" | "scatter" | "radar">;
  dataset: CsvPreview;
  onOpenImages?: OpenImages;
}) {
  const id = useId();
  const reduce = useReducedMotion();
  const rows = kind === "coverage" || kind === "row-checks" ? report.missing : report[kind];
  const coverage = kind === "coverage";
  function imageAction({ label, column, rows }: BarValue) {
    if (!onOpenImages) return;
    if (rows) return () => onOpenImages({ label: `${chartTitles[kind]} · ${label}`, rows });
    if (column === undefined || column >= dataset.headers.length) return;
    return () => onOpenImages({
      label: `${coverage ? "Filled" : "Missing"} · ${dataset.headers[column]}`,
      rows: dataset.rows.flatMap((values, row) => Boolean(values[column]?.trim()) === coverage ? [row] : []),
    });
  }

  if (kind !== "histogram") {
    const maximum = coverage ? 100 : Math.max(1, ...rows.map(({ count }) => count));
    const displayValue = (value: number) => coverage ? formatPercent.format(value / 100) : value.toLocaleString();
    return (
      <div className="eda-bar-plot">
        <ul className="eda-rank-bars">
          {rows.map((value, index) => {
            const { label, count } = value;
            const open = imageAction(value);
            const content = <>
              <span className="eda-rank-label">{label}</span><strong>{displayValue(count)}</strong>
              <span className="eda-rank-track" aria-hidden="true"><span style={{ width: `${count / maximum * 100}%` }} /></span>
            </>;
            return <li key={label} style={{ "--rank-index": index } as CSSProperties}>
              {open ? <button type="button" className="eda-rank-row" aria-label={`View images for ${label} · ${displayValue(count)}`} onClick={open}>{content}</button>
                : <div className="eda-rank-row">{content}</div>}
            </li>;
          })}
        </ul>
        {detailRows && detailRows.length > rows.length && (
          <details className="eda-chart-values"><summary>View all values</summary><dl>
            {detailRows.map((value) => {
              const open = imageAction(value);
              return <div key={value.label}><dt>{open
                ? <button className="eda-gallery-link" type="button" onClick={open} aria-label={`View images for ${value.label}`}>{value.label}</button>
                : value.label}</dt><dd>{displayValue(value.count)}</dd></div>;
            })}
          </dl></details>
        )}
      </div>
    );
  }

  const showRanges = new Set(rows.map(({ label }) => label)).size === rows.length;
  const points = rows.map(({ label, count }, index) => ({ name: showRanges ? label : `Bin ${index + 1}`, count }));

  return (
    <div className="eda-bar-plot" data-gallery-interactive={onOpenImages ? "" : undefined}
      onClick={onOpenImages ? (event) => {
        if (!(event.target instanceof Element)) return;
        const bar = event.target.closest("[data-bar-index]");
        const value = bar ? rows[Number(bar.getAttribute("data-bar-index"))] : undefined;
        if (value) imageAction(value)?.();
      } : undefined}>
      <MotionConfig reducedMotion="user">
        <BarChart className="eda-bklit-bars" data={points} orientation="vertical"
          animationDuration={reduce ? 0 : 620} barGap={.09}
          margin={{ top: 16, left: 12, right: 12, bottom: 34 }}>
          <Grid stroke="var(--border)" numTicksRows={4} fadeHorizontal={false} />
          <PlotGradient id={id} />
          <Bar dataKey="count" fill={`url(#${id})`} stroke="var(--plot-ink)" lineCap={5} animate={!reduce} fadedOpacity={.56} staggerDelay={.035} showValue
            valueLabelColor="#fff" valueLabelClassName="eda-histogram-value" />
          <BarXAxis tickerHalfWidth={0} />
        </BarChart>
      </MotionConfig>
      <details className="eda-chart-values">
        <summary>{onOpenImages ? "View values and images" : "View values"}</summary>
        <dl>
          {rows.map((value, index) => {
            const open = imageAction(value);
            return <div key={index}><dt>{open
              ? <button className="eda-gallery-link" type="button" onClick={open} aria-label={`View images for bin ${index + 1} · ${value.label}`}>{value.label}</button>
              : value.label}</dt><dd>{value.count.toLocaleString()}</dd></div>;
          })}
        </dl>
      </details>
    </div>
  );
}

const pendingPlans = new WeakMap<CsvPreview, Promise<Plan | null>>();

function requestPlan(dataset: CsvPreview, report: Report) {
  const previous = pendingPlans.get(dataset);
  if (previous) return previous;
  const pending = fetch("/api/chart-plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...report.summary,
      charts: report.cards.map(({ kind }) => kind),
      facts: report.facts.map(({ id }) => id),
    }),
  }).then(async (response) => response.ok ? await response.json() as Plan : null)
    .catch(() => null);
  pendingPlans.set(dataset, pending);
  return pending;
}

export function ChartsWorkspace({ dataset, onOpenImages }: { dataset: CsvPreview; onOpenImages?: OpenImages }) {
  const report = useMemo(() => inspectDataset(dataset), [dataset]);
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => {
    if (!dataset.rowCount || !report.cards.length) return;
    let active = true;
    void requestPlan(dataset, report).then((result) => {
      if (active) setPlan(result);
    });
    return () => { active = false; };
  }, [dataset, report]);

  const cardsByKind = new Map(report.cards.map((card) => [card.kind, card]));
  const priority = (["timeline", "funnel", "scatter", "radar"] as const).filter((kind) => cardsByKind.has(kind));
  const recommendations = plan?.charts ?? [...cardsByKind.keys()];
  const chartIds = [...new Set([...priority, ...recommendations, ...cardsByKind.keys()])];
  const cards = chartIds.flatMap((kind) => {
    const card = cardsByKind.get(kind);
    return card ? [card] : [];
  }).slice(0, Math.max(5, Math.min(plan?.charts.length ?? 6, 7)) + Number(cardsByKind.has("scatter")) + Number(cardsByKind.has("radar")))
    .sort((a, b) => plotOrder.indexOf(chartLayout[a.kind]) - plotOrder.indexOf(chartLayout[b.kind]));
  const findings = [...new Set([...(plan?.facts ?? []), ...report.facts.map(({ id }) => id)])]
    .flatMap((id) => report.facts.filter((fact) => fact.id === id)).slice(0, 4);

  return (
    <div className="eda-workspace">
      <header className="eda-overview">
        <h2>Dataset charts</h2>
        <dl><div><dt>Rows</dt><dd>{dataset.rowCount.toLocaleString()}</dd></div>
          <div><dt>Columns</dt><dd>{dataset.columnCount.toLocaleString()}</dd></div></dl>
      </header>
      {cards.length ? <div className="eda-chart-grid">
        {cards.map((card) => (
          <figure className="eda-chart-card" data-kind={card.kind} data-layout={chartLayout[card.kind]} key={card.kind} aria-label={chartTitles[card.kind]}>
            <figcaption>
              <span className="eda-chart-scope">{card.full ? "Full dataset" : `First ${dataset.rows.length} rows`}</span>
              <h3>{chartTitles[card.kind]}</h3>
              <p>{card.description}</p>
            </figcaption>
            <ChartPlot card={card} dataset={dataset} onOpenImages={onOpenImages} />
          </figure>
        ))}
      </div> : <p className="eda-chart-card">There are no data rows to chart.</p>}
      <section className="eda-findings" aria-labelledby="eda-findings-title">
        <h3 id="eda-findings-title">What the data shows</h3>
        <ul>{findings.map(({ id, text }) => <li key={id}>{text}</li>)}</ul>
      </section>
    </div>
  );
}
