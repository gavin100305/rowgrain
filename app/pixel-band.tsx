"use client";

import { useEffect, useRef } from "react";
import { UPLOAD_WAVE, UPLOAD_WAVE_MS, type UploadWaveOrigin } from "./csv/upload-wave";

const palette = {
  light: ["177, 54, 30", "199, 102, 60", "148, 75, 86"],
  dark: ["255, 124, 79", "216, 82, 53", "188, 86, 115"],
};

const trailInks = {
  light: ["174, 72, 111", "206, 65, 39", "235, 105, 52", "245, 130, 60"],
  dark: ["223, 112, 149", "252, 99, 64", "255, 148, 87", "255, 197, 130"],
};

export function PixelBand({ showWave = true }: { showWave?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const wave = useRef<HTMLCanvasElement>(null);
  const cursor = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const glow = cursor.current;
    const context = canvas?.getContext("2d");
    const light = glow?.getContext("2d");
    const waveCanvas = wave.current;
    const waveContext = waveCanvas?.getContext("2d");
    if (!glow || !light) return;

    const uploadCard = document.querySelector("#dataset .import-card");
    const hero = document.querySelector(".hero");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let pitch = 15;
    let height = 0;
    let bandHeight = 0;
    let dark = false;
    let visible = false;
    let frame = 0;
    let previous = -Infinity;
    let target: { x: number; y: number } | null = null;
    let pointer: { x: number; y: number } | null = null;
    let dirty: { left: number; top: number; right: number; bottom: number } | null = null;
    let lastFrame = 0;
    let movedAt = 0;
    const wake = new Map<number, { row: number; col: number; energy: number; seed: number }>();

    let rimCanvas: HTMLCanvasElement | null = null;
    let rimContext: CanvasRenderingContext2D | null = null;
    let rimWidth = 0;
    let rimHeight = 0;
    let rimScale = 0;
    let previousTab: HTMLButtonElement | null = null;
    let transferOpacity = 0;
    const capturedAt = new Map<number, number>();

    function prepareTabRim() {
      if (showWave) return;
      if (!rimCanvas?.isConnected) {
        rimCanvas = document.querySelector<HTMLCanvasElement>(".analysis-tab-rim");
        rimContext = rimCanvas?.getContext("2d") ?? null;
        rimWidth = 0;
      }
      const rect = rimCanvas?.getBoundingClientRect();
      if (!rimCanvas || !rimContext || !rect?.width) return;

      const scale = Math.min(devicePixelRatio, 2);
      if (rimWidth !== rect.width || rimHeight !== rect.height || rimScale !== scale) {
        rimWidth = rect.width;
        rimHeight = rect.height;
        rimScale = scale;
        rimCanvas.width = Math.round(rimWidth * scale);
        rimCanvas.height = Math.round(rimHeight * scale);
        rimContext.setTransform(scale, 0, 0, scale, 0, 0);
      }
      rimContext.clearRect(0, 0, rimWidth, rimHeight);
      return rect;
    }

    function clearGlow() {
      if (dirty) light?.clearRect(dirty.left, dirty.top, dirty.right - dirty.left, dirty.bottom - dirty.top);
      dirty = null;
    }

    function drawGlow(time: number, delta: number) {
      clearGlow();
      if (!target || !pointer || !light) return;

      const fromX = pointer.x;
      const fromY = pointer.y;
      pointer.x = target.x;
      pointer.y = target.y;

      const radius = 76;
      const offsetY = canvas?.getBoundingClientRect().top ?? -window.scrollY;
      const distance = Math.hypot(pointer.x - fromX, pointer.y - fromY);
      const samples = Math.max(1, Math.min(36, Math.ceil(distance / (pitch * .8))));
      const reach = Math.ceil(radius / pitch);
      const deposit = .16 * delta / (1000 / 60);
      const fade = .878 ** (delta / (1000 / 60));
      for (const cell of wake.values()) cell.energy *= fade;

      // Deposit light on fixed grid cells along the path, then let each cell decay.
      for (let sample = 1; sample <= samples; sample++) {
        const t = sample / samples;
        const x = fromX + (pointer.x - fromX) * t;
        const y = fromY + (pointer.y - fromY) * t - offsetY;
        const centerRow = Math.floor(y / pitch);
        const centerCol = Math.floor(x / pitch);
        for (let row = Math.max(0, centerRow - reach); row <= centerRow + reach; row++) {
          for (let col = Math.max(0, centerCol - reach); col <= centerCol + reach; col++) {
            const seed = (Math.imul(row + 7, 2654435761) ^ Math.imul(col + 11, 2246822519)) >>> 0;
            const d = Math.hypot((col + .5) * pitch - x, (row + .5) * pitch - y);
            const strength = deposit * Math.exp(-.5 * (d / 32) ** 2);
            if (d > radius || strength < .004) continue;
            const key = row * 65536 + col;
            const cell = wake.get(key);
            if (cell) cell.energy = Math.min(1, cell.energy + strength);
            else wake.set(key, { row, col, seed, energy: strength });
          }
        }
      }

      const upload = uploadCard?.getBoundingClientRect();
      const rim = prepareTabRim();
      const hoveredTab = rim ? rimCanvas?.parentElement?.querySelector<HTMLButtonElement>('[role="tab"]:hover') ?? null : null;
      if (hoveredTab && hoveredTab !== previousTab) {
        previousTab = hoveredTab;
        capturedAt.clear();
        transferOpacity = 0;
      }
      const response = 1 - Math.exp(-delta / (hoveredTab ? 54 : 105));
      transferOpacity += ((hoveredTab ? 1 : 0) - transferOpacity) * response;
      const segment = transferOpacity > .015 ? previousTab?.getBoundingClientRect() : undefined;
      const idle = time - movedAt > .22;
      const bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
      for (const [key, cell] of wake) {
        if (cell.energy < .01) {
          wake.delete(key);
          capturedAt.delete(key);
          continue;
        }
        const x = cell.col * pitch;
        const y = cell.row * pitch + offsetY;
        if (y + pitch < 0 || y > innerHeight || x > width) continue;
        const phase = time * 5 + (cell.seed % 89) * .43;
        const charge = cell.energy + Math.sin(phase) * (idle ? .13 : .035);
        if (charge < .22) continue;
        const color = trailInks[dark ? "dark" : "light"][charge >= .88 ? 3 : charge >= .64 ? 2 : charge >= .42 ? 1 : 0];
        const alpha = Math.min(1, .36 + charge * .7);
        let transfer = 0;
        if (rim && rimContext && segment) {
          const centerX = x + pitch / 2;
          const centerY = y + pitch / 2;
          const upper = centerY < (segment.top + segment.bottom) / 2;
          const edge = upper ? segment.top : segment.bottom;
          const sideDistance = Math.max(0, segment.left - centerX, centerX - segment.right);
          const approach = Math.max(0, 1 - Math.hypot(centerY - edge, sideDistance) / 54);
          transfer = approach * approach * (3 - 2 * approach) * transferOpacity;
          if (transfer > .035) {
            const started = capturedAt.get(key) ?? time;
            capturedAt.set(key, started);
            const progress = Math.min(1, (time - started) / .32);
            const eased = 1 - (1 - progress) ** 3;
            const minX = segment.left - rim.left + 10;
            const maxX = segment.right - rim.left - 14;
            const entryX = Math.max(minX, Math.min(maxX, centerX - rim.left));
            const destination = Math.max(minX, Math.min(maxX, pointer.x - rim.left + (cell.seed % 27 - 13)));
            const localX = entryX + (destination - entryX) * eased;
            const inset = (3 + eased * (7 + cell.seed % 5)) * (upper ? 1 : -1);
            const localY = edge - rim.top + inset - (upper ? 0 : 4);
            const size = 3 + cell.seed % 3;
            rimContext.fillStyle = `rgba(${color}, ${alpha * transfer * (.44 + .56 * Math.sin(Math.PI * progress))})`;
            rimContext.fillRect(localX, localY, size, size);
          }
        }
        light.fillStyle = `rgba(${color}, ${alpha * (1 - transfer * .74)})`;
        light.fillRect(x, y, pitch - 3, pitch - 3);
        bounds.left = Math.min(bounds.left, x);
        bounds.top = Math.min(bounds.top, y);
        bounds.right = Math.max(bounds.right, x + pitch);
        bounds.bottom = Math.max(bounds.bottom, y + pitch);
      }
      if (Number.isFinite(bounds.left)) dirty = bounds;
      if (upload) light.clearRect(upload.left, upload.top, upload.width, upload.height);
    }

    function draw(time: number) {
      if (!context) return;
      context.clearRect(0, 0, width, height);
      const inks = palette[dark ? "dark" : "light"];
      for (let y = 0, row = 0; y < height; y += pitch, row++) {
        for (let x = 0, column = 0; x < width; x += pitch, column++) {
          const u = (x + pitch / 2) / width;
          const v = (y + pitch / 2) / bandHeight;
          const bottom = 0.29 + 0.71 * Math.sin(Math.PI * u) ** 1.35;
          const edge = Math.max(0, Math.min(1, (bottom - v) / 0.14));
          if (edge === 0) {
            const seed = (Math.imul(row + 7, 2654435761) ^ Math.imul(column + 11, 2246822519)) >>> 0;
            const scattered = seed % 13 === 0;
            if (!scattered) continue;

            const cycle = (time / (5 + (seed % 8)) + (seed % 127) / 127) % 1;
            const twinkle = scattered ? Math.max(0, 1 - Math.abs(cycle - 0.5) * 15) ** 2 : 0;
            const alpha = .022 + twinkle * .11;
            context.fillStyle = `rgba(${inks[seed % inks.length]}, ${alpha})`;
            context.fillRect(x, y, pitch - 3, pitch - 3);
            continue;
          }

          const phase = u * 19 - v * 11 - time * 0.62 + Math.sin(v * 13 + time * 0.16);
          const front = (1 + Math.sin(phase)) / 2;
          const shimmer = (1 + Math.sin(time * 0.75 + row * 3.71 + column * 5.37)) / 2;
          const step = Math.round(Math.min(1, front * 0.7 + shimmer * 0.3) * 5) / 5;
          const alpha = edge ** 1.4 * (0.09 + step * (dark ? .5 : .39));
          context.fillStyle = `rgba(${inks[front > 0.7 ? 0 : front > 0.35 ? 1 : 2]}, ${alpha})`;
          context.fillRect(x, y, pitch - 3, pitch - 3);
        }
      }
    }

    let burst: { started: number; pageX: number; pageY: number; radius: number } | null = null;

    function drawUploadWave(time: number) {
      if (!burst || !waveContext) return;
      waveContext.clearRect(0, 0, innerWidth, innerHeight);
      const progress = (time - burst.started) / UPLOAD_WAVE_MS;
      if (progress >= 1) {
        burst = null;
        return;
      }
      const x = burst.pageX - scrollX;
      const y = burst.pageY - scrollY;
      const thickness = Math.max(76, burst.radius * .13);
      const radius = (1 - (1 - Math.max(0, progress)) ** 1.18) * (burst.radius + thickness);
      const startY = -scrollY % pitch;
      const startX = -scrollX % pitch;
      const ink = palette[dark ? "dark" : "light"];
      for (let row = startY; row < innerHeight; row += pitch) {
        for (let col = startX; col < innerWidth; col += pitch) {
          const distance = Math.hypot(col + pitch / 2 - x, row + pitch / 2 - y);
          const behind = radius - distance;
          if (behind < 0 || behind > thickness * 2) continue;
          const intensity = Math.max(0, 1 - Math.abs(behind - thickness * .25) / (thickness * 1.65)) ** 1.24;
          const tail = Math.min(1, (1 - progress) * 9);
          waveContext.fillStyle = `rgba(${ink[intensity > .7 ? 0 : intensity > .35 ? 1 : 2]}, ${Math.min(1, intensity * 1.35) * tail})`;
          waveContext.fillRect(col, row, pitch - 3, pitch - 3);
        }
      }
    }

    function onUploadWave(event: Event) {
      if (!waveContext || motion.matches) return;
      const { x, y } = (event as CustomEvent<UploadWaveOrigin>).detail;
      burst = {
        started: performance.now(), pageX: x + scrollX, pageY: y + scrollY,
        radius: Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)),
      };
      if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
    }

    function tick(time: number) {
      frame = 0;
      if (visible && time - previous >= 32) {
        draw(time / 1000);
        previous = time;
      }
      if (burst) drawUploadWave(time);
      if (target) drawGlow(time / 1000, Math.min(50, time - lastFrame));
      lastFrame = time;
      if ((visible || target || burst) && !motion.matches && !document.hidden) frame = requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (motion.matches) {
        clearPointer();
        burst = null;
        waveContext?.clearRect(0, 0, innerWidth, innerHeight);
        draw(5);
      } else if ((visible || target || burst) && !document.hidden) {
        frame = requestAnimationFrame(tick);
      }
    }

    function resize() {
      const bounds = canvas?.getBoundingClientRect();
      width = bounds?.width ?? document.documentElement.clientWidth;
      pitch = width < 640 ? 11 : 15;
      const scale = Math.min(devicePixelRatio, 2);
      if (canvas && context && bounds) {
        const upload = uploadCard?.getBoundingClientRect();
        bandHeight = upload ? upload.top - bounds.top + upload.height * 0.72 : Math.min(window.innerHeight * 0.55, 480);
        height = Math.ceil(bandHeight + 72);
        canvas.style.height = `${height}px`;
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        context.setTransform(scale, 0, 0, scale, 0, 0);
      }
      if (glow && light) {
        wake.clear();
        capturedAt.clear();
        glow.width = Math.round(innerWidth * scale);
        glow.height = Math.round(innerHeight * scale);
        light.setTransform(scale, 0, 0, scale, 0, 0);
      }
      if (waveCanvas && waveContext) {
        waveCanvas.width = Math.round(innerWidth * scale);
        waveCanvas.height = Math.round(innerHeight * scale);
        waveContext.setTransform(scale, 0, 0, scale, 0, 0);
      }
      draw(motion.matches ? 5 : performance.now() / 1000);
    }

    function updateTheme() {
      dark = document.documentElement.classList.contains("dark");
      draw(motion.matches ? 5 : performance.now() / 1000);
    }

    function move(event: PointerEvent) {
      if (motion.matches || event.pointerType !== "mouse") return;
      movedAt = performance.now() / 1000;
      target = { x: event.clientX, y: event.clientY };
      pointer ??= { ...target };
      if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
    }

    function clearPointer() {
      target = null;
      pointer = null;
      wake.clear();
      capturedAt.clear();
      previousTab = null;
      transferOpacity = 0;
      clearGlow();
      rimContext?.clearRect(0, 0, rimWidth, rimHeight);
    }

    const size = new ResizeObserver(resize);
    if (hero) size.observe(hero);
    if (uploadCard) size.observe(uploadCard);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    if (canvas) visibility.observe(canvas);
    const theme = new MutationObserver(updateTheme);
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener(UPLOAD_WAVE, onUploadWave);
    window.addEventListener("pointermove", move);
    window.addEventListener("resize", resize);
    window.addEventListener("blur", clearPointer);
    document.documentElement.addEventListener("pointerleave", clearPointer);
    updateTheme();
    resize();
    sync();

    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      visibility.disconnect();
      theme.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener(UPLOAD_WAVE, onUploadWave);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("resize", resize);
      window.removeEventListener("blur", clearPointer);
      document.documentElement.removeEventListener("pointerleave", clearPointer);
    };
  }, [showWave]);

  return (
    <>
      {showWave && <canvas ref={ref} className="pixel-band" aria-hidden="true" />}
      {showWave && <canvas ref={wave} className="pointer-pixels upload-wave-pixels" aria-hidden="true" />}
      <canvas ref={cursor} className="pointer-pixels" aria-hidden="true" />
    </>
  );
}
