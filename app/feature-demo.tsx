"use client";

import { ArrowDownRight, Check, Copy, FileSpreadsheet } from "lucide-react";
import { animate, motion, MotionConfig, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { PieChart } from "./bklit/pie-chart";
import { PieSlice } from "./bklit/pie-slice";

const regions = [
  { label: "West", value: 28, missing: 0, color: "#ff7957" },
  { label: "North", value: 17, missing: 2, color: "#f5b374" },
  { label: "East", value: 23, missing: 1, color: "#cc7582" },
  { label: "South", value: 12, missing: 0, color: "#f4d5a6" },
];

const totalOrders = regions.reduce((sum, region) => sum + region.value, 0);
const examplePrompt = "Use this dataset profile as context for my next task. Flag data-quality issues and state any assumptions.\n\nDataset: orders.csv\nRows: 80\nMissing order totals: 3\nOrders by region: West 28, North 17, East 23, South 12.";

function useSpotlight(card: RefObject<HTMLElement | null>, interval: number, start: number, engaged: boolean) {
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    if (!card.current || engaged || !("IntersectionObserver" in window)) return;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    function tick() {
      setStep((previous) => previous === null ? start : (previous + 1) % regions.length);
      timeout = setTimeout(tick, interval);
    }

    function sync() {
      clearTimeout(timeout);
      if (!visible || preference.matches || document.hidden) {
        setStep(null);
        return;
      }
      timeout = setTimeout(tick, interval / 2);
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }, { threshold: .2 });
    observer.observe(card.current);
    preference.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearTimeout(timeout);
      observer.disconnect();
      preference.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [card, engaged, interval, start]);

  return step;
}

function ChartNumber({ value, percent }: { value: number; percent: boolean }) {
  const displayed = useMotionValue(value);
  const rounded = useTransform(displayed, (current) => Math.round(current));
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion) {
      displayed.set(value);
      return;
    }

    const animation = animate(displayed, value, { duration: .38, ease: "easeOut" });
    return () => animation.stop();
  }, [displayed, reducedMotion, value]);

  return <strong><motion.span>{rounded}</motion.span>{percent && "%"}</strong>;
}

export function FeatureDemo() {
  const [selection, setSelection] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [row, setRow] = useState<number | null>(null);
  const [copied, setCopied] = useState<"idle" | "success" | "manual">("idle");
  const [rowHovered, setRowHovered] = useState<number | null>(null);
  const chartCard = useRef<HTMLElement>(null);
  const csvCard = useRef<HTMLElement>(null);
  const sliceSpotlight = useSpotlight(chartCard, 1750, 0, hovered !== null || selection !== null);
  const rowSpotlight = useSpotlight(csvCard, 1220, 2, rowHovered !== null || row !== null);
  const active = hovered ?? selection ?? sliceSpotlight;
  const activeRow = rowHovered ?? row ?? rowSpotlight;
  const region = active === null ? null : regions[active];

  async function copyExample() {
    try {
      await navigator.clipboard.writeText(examplePrompt);
      setCopied("success");
    } catch {
      setCopied("manual");
    }
  }

  return (
    <div className="feature-layout">
      <article ref={chartCard} className="profile-feature" data-scroll-entry>
        <header>
          <h3>See the whole picture</h3>
          <p>Pick a region to see how much of the dataset it represents.</p>
        </header>
        <figure className="distribution-figure" aria-label="Sample orders by region">
          <div className="distribution-dial">
            <MotionConfig reducedMotion="user">
              <PieChart className="distribution-chart" data={regions} innerRadius={86} padAngle={0.045}
              startAngle={0} endAngle={2 * Math.PI} hoverOffset={13} hoveredIndex={active} onHoverChange={setHovered}>
              {regions.map((item, index) => (
                <PieSlice key={item.label} index={index} animate={false} />
              ))}
              </PieChart>
            </MotionConfig>
            <div className="distribution-center" aria-hidden="true">
              <ChartNumber value={region ? Math.round(region.value / totalOrders * 100) : totalOrders} percent={region !== null} />
              <span>{region ? `${region.label} · ${region.value} orders` : "sample orders"}</span>
            </div>
          </div>
          <div className="distribution-legend" role="group" aria-label="Select a region">
            {regions.map((item, index) => (
              <button key={item.label} type="button" aria-pressed={selection === index} data-active={active === index}
                onPointerEnter={() => setHovered(index)} onPointerLeave={() => setHovered(null)}
                onFocus={() => setHovered(index)} onBlur={() => setHovered(null)}
                onClick={() => setSelection((previous) => previous === index ? null : index)}>
                <span className="distribution-swatch" style={{ backgroundColor: item.color }} aria-hidden="true" />
                <span>{item.label}</span><strong>{item.value}</strong>
              </button>
            ))}
          </div>
          <span role="status" className="sr-only">
            {selection === null ? `${totalOrders} total orders` : `${regions[selection].label}, ${regions[selection].value} orders, ${Math.round(regions[selection].value / totalOrders * 100)} percent of total`}
          </span>
        </figure>
      </article>

      <article ref={csvCard} className="csv-feature" data-scroll-entry>
        <header className="csv-card-heading">
          <div><h3>Spot the blanks</h3><p>Find missing values in the CSV preview.</p></div>
          <FileSpreadsheet size={29} strokeWidth={1.5} aria-hidden="true" />
        </header>
        <table className="example-table" aria-label="Sample orders spreadsheet">
          <caption><span>orders.csv</span><span>3 missing totals</span></caption>
          <thead><tr><th scope="col">Region</th><th scope="col">Orders</th><th scope="col">Missing</th></tr></thead>
          <tbody>{regions.map((item, index) => (
            <tr key={item.label} data-active={activeRow === index}
              onPointerEnter={() => setRowHovered(index)} onPointerLeave={() => setRowHovered(null)}>
              <th scope="row"><button type="button" aria-pressed={row === index}
                onFocus={() => setRowHovered(index)} onBlur={() => setRowHovered(null)}
                onClick={() => setRow((previous) => previous === index ? null : index)}>{item.label}</button></th>
              <td>{item.value}</td><td><span data-missing={item.missing > 0}>{item.missing}</span></td>
            </tr>
          ))}</tbody>
        </table>
      </article>

      <article className="prompt-feature" data-scroll-entry>
        <header><h3>Pick up in your agent</h3><p>Copy the profile and quality flags in one prompt.</p></header>
        <div className="prompt-sheet" data-copied={copied === "success"}>
          <div className="prompt-sheet-header"><span>Sample prompt</span><ArrowDownRight size={16} aria-hidden="true" /></div>
          <p>Flag data-quality issues and state any assumptions.</p>
          <div className="prompt-sheet-footer">
            <code>orders.csv</code>
            <button type="button" className="prompt-copy" onClick={copyExample}>
              {copied === "success" ? <Check size={15} /> : <Copy size={15} />}
              {copied === "success" ? "Copied" : "Copy sample"}
            </button>
          </div>
          <span role="status" className="sr-only">{copied === "success" && "Sample prompt copied."}</span>
          {copied === "manual" && <textarea className="prompt-fallback" readOnly aria-label="Sample agent prompt" value={examplePrompt} onFocus={(event) => event.currentTarget.select()} />}
        </div>
      </article>
    </div>
  );
}
