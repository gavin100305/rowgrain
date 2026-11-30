"use client";

import { useRef } from "react";
import { useElementSize } from "./chart-parent-size";
import { StaticSeriesPointMarker } from "./series-point-marker";

export type ScatterPoint = { row: number; x: number; y: number };

const ticks = [0, .5, 1];
const tickFormat = new Intl.NumberFormat(undefined, { notation: "compact", maximumSignificantDigits: 4 });

const scientificTicks = new Intl.NumberFormat(undefined, { notation: "scientific", maximumSignificantDigits: 3 });

function formatTick(value: number) {
  const magnitude = Math.abs(value);
  return (magnitude >= 1e15 || (magnitude > 0 && magnitude < .001) ? scientificTicks : tickFormat).format(value);
}

export function unitPosition(value: number, min: number, max: number) {
  const span = max - min;
  return Number.isFinite(span)
    ? (value - min) / span
    : (value / 2 - min / 2) / (max / 2 - min / 2);
}

// Bklit's scatter point primitive with linear numeric axes.
export function NumericScatter({ points, color, active, onPointChange }: {
  points: ScatterPoint[];
  color: string;
  active: number | null;
  onPointChange: (row: number | null) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const { width } = useElementSize(container);
  const minX = Math.min(...points.map(({ x }) => x));
  const maxX = Math.max(...points.map(({ x }) => x));
  const minY = Math.min(...points.map(({ y }) => y));
  const maxY = Math.max(...points.map(({ y }) => y));
  const left = 62;
  const right = width - 40;
  const top = 14;
  const bottom = 162;
  const xAt = (position: number) => left + position * (right - left);
  const yAt = (position: number) => bottom - position * (bottom - top);

  return (
    <div className="eda-scatter-art" ref={container}>
      {right > left && (
        <svg aria-hidden="true" width={width} height={190} onPointerLeave={() => onPointChange(null)}>
          {ticks.map((position) => (
            <g key={position}>
              <path d={`M${left},${yAt(position)}H${right} M${xAt(position)},${top}V${bottom}`}
                fill="none" stroke="var(--border)" />
              <text x={left - 8} y={yAt(position)} dominantBaseline="middle" textAnchor="end">
                {formatTick(minY * (1 - position) + maxY * position)}
              </text>
              <text x={xAt(position)} y={bottom + 18} textAnchor="middle">
                {formatTick(minX * (1 - position) + maxX * position)}
              </text>
            </g>
          ))}
          {points.map(({ row, x, y }) => {
            const cx = xAt(unitPosition(x, minX, maxX));
            const cy = yAt(unitPosition(y, minY, maxY));
            return (
              <g key={row} onPointerEnter={() => onPointChange(row)} onPointerLeave={() => onPointChange(null)}
                opacity={active === null || active === row ? 1 : .4}>
                <circle cx={cx} cy={cy} r={10} fill="transparent" />
                <StaticSeriesPointMarker cx={cx} cy={cy} radius={4} scale={active === row ? 1.4 : 1}
                  fill={color} strokeWidth={0} />
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
