"use client";

import { MotionConfig, useReducedMotion } from "motion/react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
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
import { LineSparkline } from "../bklit/sparkline";
import { Grid } from "../bklit/grid";
import { ChartNumber } from "../bklit/chart-number";
import { useElementSize } from "../bklit/chart-parent-size";
import { PieChart } from "../bklit/pie-chart";
import { PieSlice } from "../bklit/pie-slice";
import type { CsvPreview } from "../csv/preview";
import { chartTitles, dateBuckets, inspectDataset, type ChartKind } from "./chart-data";

type Report = ReturnType<typeof inspectDataset>;
type Card = Report["cards"][number];
type Plan = { charts: ChartKind[]; facts: string[] };

const inks = ["var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--primary)"];
const palette: Record<ChartKind, number> = {
  completeness: 0, coverage: 1, "row-checks": 3, schema: 1,
  missing: 4, makeup: 2, histogram: 0, frequency: 3, timeline: 2, funnel: 0, scatter: 1, radar: 0,
};
const chartLayout: Record<ChartKind, "bar" | "funnel" | "line" | "scatter" | "compact"> = {
  coverage: "bar", "row-checks": "bar", missing: "bar", histogram: "bar", frequency: "bar",
  funnel: "funnel", timeline: "line", scatter: "scatter",
  radar: "compact", completeness: "compact", schema: "compact", makeup: "compact",
};
const plotOrder = ["bar", "funnel", "line", "scatter", "compact"];

const formatPercent = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });

function PlotGradient({ id, color }: { id: string; color: string }) {
  return (
    <linearGradient id={id} x1="0%" y1="100%" x2="0%" y2="0%">
      <stop stopColor={color} stopOpacity={.63} />
      <stop offset="100%" stopColor={color} />
    </linearGradient>
  );
}

function CompositionPlot({ kind, report }: Card) {
  const reduce = useReducedMotion();
  const [hovered, setHovered] = useState<number | null>(null);
  const [selection, setSelection] = useState<number | null>(null);
  const active = hovered ?? selection;
  const dial = useRef<HTMLDivElement>(null);
  const { width } = useElementSize(dial);
  const slices = report.makeup.map((item, i) => ({
    ...item,
    color: item.label === "Missing" ? inks[4] : inks[(palette[kind] + i) % inks.length],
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
          <PieChart className="eda-donut-art" data={slices} innerRadius={width * .29} padAngle={.045}
            hoverOffset={Math.min(15, width * .075)} hoveredIndex={active} onHoverChange={setHovered}>
            {slices.map(({ label }, index) => <PieSlice key={label} index={index} animate={false} hoverEffect={reduce ? "none" : "translate"} />)}
          </PieChart>
          <div className="eda-donut-center" aria-hidden="true"><ChartNumber key={String(percent)} value={center} percent={percent} fractional={percent} /><span>{caption}</span></div>
        </div>
      </MotionConfig>
      <ul>
        {slices.map(({ label, value, color }, index) => (
          <li key={label}>
            <button type="button" aria-pressed={selection === index} data-active={active === index}
              onPointerEnter={() => setHovered(index)} onPointerLeave={() => setHovered(null)}
              onFocus={() => setHovered(index)} onBlur={() => setHovered(null)}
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

function TimelinePlot({ report }: Card) {
  const { buckets, step } = dateBuckets(report.timeline);
  const [active, setActive] = useState<number | null>(null);
  const point = active === null ? null : buckets[active];

  return (
    <div className="eda-bar-plot">
      <div className="eda-line-readout">
        <span>{point?.range ?? (step === 1 ? "Daily record count" : `Records per ${step.toLocaleString()} days`)}</span>
        {point && <strong>{point.count.toLocaleString()} records</strong>}
      </div>
      <LineSparkline data={buckets} dataKey="count" height={156} padding={12} strokeWidth={2.5}
        color={inks[palette.timeline]} curve="linear" yDomain={[0, undefined]} endDot
        onHoverChange={setActive} aria-label="Sample record count over time" />
      <div className="eda-line-axis"><span>{buckets[0].label}</span><span>{report.timeline.at(-1)?.label}</span></div>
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

function ScatterPlot({ data }: { data: NonNullable<Card["scatter"]> }) {
  const [active, setActive] = useState<number | null>(null);
  const point = data.points.find(({ row }) => row === active);
  return (
    <div className="eda-bar-plot">
      <div className="eda-line-readout">
        <span>Y · {data.yLabel}</span>
      </div>
      <NumericScatter points={data.points} color={inks[palette.scatter]} active={active} onPointChange={setActive} />
      <div className="eda-line-axis"><span>X · {data.xLabel}</span>
        {point && <strong>Row {point.row} · X {displayNumber(point.x)} · Y {displayNumber(point.y)}</strong>}
      </div>
      <details className="eda-chart-values"><summary>View values</summary><dl>
        {data.points.map(({ row, x, y }) => (
          <div key={row}><dt>Row {row}</dt><dd>X {displayNumber(x)} · Y {displayNumber(y)}</dd></div>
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

function ChartPlot(card: Card) {
  const { kind } = card;
  if (kind === "scatter") return card.scatter && <ScatterPlot data={card.scatter} />;
  if (kind === "radar") return card.radar && <RadarPlot data={card.radar} />;
  if (kind === "timeline") return <TimelinePlot {...card} />;
  if (kind === "funnel") return <FunnelPlot {...card} />;
  if (kind === "makeup" || kind === "schema" || kind === "completeness") return <CompositionPlot {...card} />;
  return <BarPlot {...card} kind={kind} />;
}

function BarPlot({ kind, report, detailRows }: Card & { kind: Exclude<ChartKind, "makeup" | "schema" | "completeness" | "timeline" | "funnel" | "scatter" | "radar"> }) {
  const id = useId();
  const reduce = useReducedMotion();
  const color = inks[palette[kind]];
  const rows = kind === "coverage" || kind === "row-checks" ? report.missing : report[kind];
  const coverage = kind === "coverage";
  const points = rows.map(({ label, count }, index) => ({
    name: kind === "histogram" ? `Bin ${index + 1}` : label,
    count,
    ...(coverage ? { unfilled: 100 - count } : {}),
  }));
  const displayValue = (value: number) => coverage ? formatPercent.format(value / 100) : value.toLocaleString();

  return (
    <div className="eda-bar-plot">
      <MotionConfig reducedMotion="user">
        <BarChart className="eda-bklit-bars" data={points} orientation="vertical"
          animationDuration={reduce ? 0 : 960} stacked={coverage} barGap={coverage ? .53 : .4}
          margin={{ top: 10, left: 12, right: 12, bottom: 34 }}>
          <Grid stroke="var(--border)" numTicksRows={4} fadeHorizontal={false} />
          <PlotGradient id={id} color={color} />
          <Bar dataKey="count" fill={`url(#${id})`} stroke={color} lineCap="butt" animate={!reduce} fadedOpacity={.56} staggerDelay={.075} showValue
            valueLabelFormatter={displayValue} valueLabelColor="var(--background)" />
          {coverage && <Bar dataKey="unfilled" fill="var(--secondary)" lineCap="butt" animate={!reduce} />}
          <BarXAxis />
        </BarChart>
      </MotionConfig>
      <details className="eda-chart-values">
        <summary>View values</summary>
        <dl>
          {(detailRows ?? rows).map(({ label, count }, index) => (
            <div key={index}><dt>{kind === "histogram" ? `Bin ${index + 1} · ${label}` : label}</dt><dd>{displayValue(count)}</dd></div>
          ))}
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

export function ChartsWorkspace({ dataset }: { dataset: CsvPreview }) {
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
            <ChartPlot {...card} />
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
