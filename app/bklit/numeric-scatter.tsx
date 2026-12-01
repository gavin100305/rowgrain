"use client";

import { useRef, type MouseEvent } from "react";
import { useElementSize } from "./chart-parent-size";
import { localPoint } from "./local-point";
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
export function NumericScatter({ points, color, active, onPointChange, onPointSelect }: {
  points: ScatterPoint[];
  color: string;
  active: number | null;
  onPointChange: (row: number | null) => void;
  onPointSelect?: (row: number) => void;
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
  const markers = points.map(({ row, x, y }) => ({
    row, cx: xAt(unitPosition(x, minX, maxX)), cy: yAt(unitPosition(y, minY, maxY)),
  }));

  function closestRow(event: MouseEvent<SVGSVGElement>) {
    const point = localPoint(event.currentTarget, event);
    if (!point) return null;
    let distance = 14 ** 2;
    let nearest = null;
    for (const { row, cx, cy } of markers) {
      const squared = (point.x - cx) ** 2 + (point.y - cy) ** 2;
      if (squared < distance) {
        distance = squared;
        nearest = row;
      }
    }
    return nearest;
  }

  return (
    <div className="eda-scatter-art" ref={container}>
      {right > left && (
        <svg aria-hidden="true" width={width} height={190} onPointerLeave={() => onPointChange(null)}
          onPointerMove={(event) => onPointChange(closestRow(event))}
          onClick={onPointSelect && ((event) => {
            const row = closestRow(event);
            if (row !== null) onPointSelect(row);
          })}
          className={onPointSelect && active !== null ? "cursor-pointer" : undefined}>
          <rect width={width} height={190} fill="transparent" />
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
          {markers.map(({ row, cx, cy }) => (
            <g key={row} data-scatter-row={row} opacity={active === null || active === row ? 1 : .4}>
              <StaticSeriesPointMarker cx={cx} cy={cy} radius={4} scale={active === row ? 1.4 : 1}
                fill={color} strokeWidth={0} />
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}
