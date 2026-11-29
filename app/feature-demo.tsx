"use client";

import { ArrowRight, Check, Copy, Pause, Play } from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { Bar } from "./bklit/bar";
import { BarChart } from "./bklit/bar-chart";
import { BarYAxis } from "./bklit/bar-y-axis";
import { Grid } from "./bklit/grid";

const regions = [
  { name: "West", orders: 28, missing: 0 },
  { name: "North", orders: 17, missing: 2 },
  { name: "East", orders: 23, missing: 1 },
  { name: "South", orders: 12, missing: 0 },
];

const rankedRegions = [...regions].sort((a, b) => b.orders - a.orders);

const examplePrompt = "Use this dataset profile as context for my next task. Flag data-quality issues and state any assumptions.\n\nDataset: orders.csv\nRows: 80\nMissing order totals: 3\nOrders by region: West 28, North 17, East 23, South 12.";

function useHighlight(card: RefObject<HTMLElement | null>, motionAllowed: boolean, interval: number, initial: number) {
  const [step, setStep] = useState(initial);
  const [hovered, setHovered] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!motionAllowed || paused || hovered !== null || !card.current) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (entry.isIntersecting) {
        timer = setInterval(() => {
          if (!document.hidden) setStep((index) => (index + 1) % regions.length);
        }, interval);
      }
    }, { threshold: 0.25 });
    observer.observe(card.current);
    return () => { observer.disconnect(); clearInterval(timer); };
  }, [card, hovered, interval, motionAllowed, paused]);

  return { active: hovered ?? step, step, setStep, setHovered, paused, setPaused };
}

export function FeatureDemo() {
  const [motionAllowed, setMotionAllowed] = useState(false);
  const [copied, setCopied] = useState<"idle" | "success" | "manual">("idle");
  const chartCard = useRef<HTMLElement>(null);
  const csvCard = useRef<HTMLElement>(null);
  const chart = useHighlight(chartCard, motionAllowed, 1450, 0);
  const table = useHighlight(csvCard, motionAllowed, 2050, 2);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMotionAllowed(!preference.matches);
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  async function copyExample() {
    try {
      await navigator.clipboard.writeText(examplePrompt);
      setCopied("success");
    } catch {
      setCopied("manual");
    }
  }

  return (
    <div className="feature-layout" data-scroll-entry>
      <article ref={chartCard} className="profile-feature">
        <h3>See the distribution</h3>
        <p>Compare counts across categories and see where the data clusters.</p>
        <div className="chart-example" data-active={chart.active}
          onPointerMove={(event) => {
            const target = event.target;
            if (!(target instanceof Element)) return;
            const index = target.closest("[data-bar-index]")?.getAttribute("data-bar-index");
            chart.setHovered(index == null ? null : Number(index));
          }}
          onPointerLeave={() => chart.setHovered(null)}>
          <div className="demo-toolbar"><span>Example · Orders by region</span>
            {motionAllowed && <button className="demo-control" type="button" aria-label={chart.paused ? "Play chart highlights" : "Pause chart highlights"} onClick={() => chart.setPaused((value) => !value)}>
              {chart.paused ? <Play size={15} /> : <Pause size={15} />}
            </button>}
          </div>
          <div aria-hidden="true">
            <BarChart data={rankedRegions} orientation="horizontal" aspectRatio="1.75 / 1" animationDuration={0} margin={{ top: 14, bottom: 14, left: 65, right: 22 }} barGap={0.39}>
              <Grid horizontal={false} vertical numTicksColumns={4} stroke="var(--border)" strokeDasharray="0" />
              <Bar dataKey="orders" fill="var(--primary)" lineCap={5} showValue valueLabelColor="#101725" animate={false} fadedOpacity={1} />
              <BarYAxis />
            </BarChart>
          </div>
          <div className="demo-readout"><strong>{rankedRegions[chart.active].name}</strong><span>{rankedRegions[chart.active].orders} orders</span></div>
        </div>
      </article>

      <article ref={csvCard} className="csv-feature">
        <h3>Inspect the CSV</h3>
        <p>Read the rows and spot missing values before they surprise you later.</p>
        <table className="example-table" aria-label="Example CSV profile by region">
          <caption>
            <span>orders.csv · Summary by region</span>
            {motionAllowed && <button className="demo-control" type="button" aria-label={table.paused ? "Play CSV highlights" : "Pause CSV highlights"} onClick={() => table.setPaused((value) => !value)}>
              {table.paused ? <Play size={15} /> : <Pause size={15} />}
            </button>}
          </caption>
          <thead><tr><th scope="col">Region</th><th scope="col">Orders</th><th scope="col">Missing totals</th></tr></thead>
          <tbody>{regions.map((region, index) => (
            <tr key={region.name} data-active={table.active === index} onPointerEnter={() => table.setHovered(index)} onPointerLeave={() => table.setHovered(null)}>
              <th scope="row"><button type="button" aria-pressed={table.step === index}
                onFocus={() => table.setHovered(index)} onBlur={() => table.setHovered(null)}
                onClick={() => { table.setStep(index); table.setPaused(true); }}>
                {region.name}
              </button></th>
              <td>{region.orders}</td><td>{region.missing}</td>
            </tr>
          ))}</tbody>
        </table>
      </article>

      <article className="prompt-feature">
        <div className="prompt-intro">
          <h3>Give your agent the context</h3>
          <p>Turn your data profile into a prompt with dimensions, column types, and quality flags. The raw file stays in your browser.</p>
        </div>
        <div className="prompt-sheet">
          <div className="prompt-sheet-header"><strong>Example agent prompt</strong><ArrowRight size={16} aria-hidden="true" /></div>
          <p>Use this dataset profile as context for my next task. Flag data-quality issues and state any assumptions.</p>
          <div className="prompt-facts"><code>orders.csv</code><span>80 rows · 3 missing totals</span></div>
          <button type="button" className="prompt-copy" onClick={copyExample}>{copied === "success" ? <Check size={15} /> : <Copy size={15} />} Copy sample</button>
          <span role="status" className="sr-only">{copied === "success" && "Sample prompt copied."}</span>
          {copied === "manual" && <textarea className="prompt-fallback" readOnly aria-label="Sample agent prompt" value={examplePrompt} onFocus={(event) => event.currentTarget.select()} />}
        </div>
      </article>
    </div>
  );
}
