"use client";

import { useEffect, useRef } from "react";

const palette = {
  light: ["177, 54, 30", "199, 102, 60", "148, 75, 86"],
  dark: ["255, 124, 79", "216, 82, 53", "188, 86, 115"],
};

export function PixelBand() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let bandHeight = 0;
    let dark = false;
    let frame = 0;
    let previous = -Infinity;
    let pointer: { x: number; y: number } | null = null;

    function draw(time: number) {
      if (!context) return;
      context.clearRect(0, 0, width, height);
      const pitch = width < 640 ? 11 : 15;
      const inks = palette[dark ? "dark" : "light"];
      for (let y = 0, row = 0; y < height; y += pitch, row++) {
        for (let x = 0, column = 0; x < width; x += pitch, column++) {
          const u = (x + pitch / 2) / width;
          const v = (y + pitch / 2) / bandHeight;
          const bottom = 0.29 + 0.67 * Math.sin(Math.PI * u) ** 1.35;
          const edge = Math.max(0, Math.min(1, (bottom - v) / 0.14));
          const near = pointer
            ? Math.max(0, 1 - Math.hypot(x + pitch / 2 - pointer.x, y + pitch / 2 - pointer.y) / 115)
            : 0;
          if (edge === 0) {
            const seed = (Math.imul(row + 7, 2654435761) ^ Math.imul(column + 11, 2246822519)) >>> 0;
            const scattered = seed % 13 === 0;
            if (!scattered && near === 0) continue;

            const cycle = (time / (5 + (seed % 8)) + (seed % 127) / 127) % 1;
            const twinkle = scattered ? Math.max(0, 1 - Math.abs(cycle - 0.5) * 15) ** 2 : 0;
            const alpha = (scattered ? 0.045 : 0) + twinkle * 0.13 + near ** 2 * 0.28;
            context.fillStyle = `rgba(${inks[near > 0.25 ? 0 : seed % inks.length]}, ${alpha})`;
            context.fillRect(x, y, pitch - 3, pitch - 3);
            continue;
          }

          const phase = u * 19 - v * 11 - time * 0.62 + Math.sin(v * 13 + time * 0.16);
          const front = (1 + Math.sin(phase)) / 2;
          const shimmer = (1 + Math.sin(time * 0.75 + row * 3.71 + column * 5.37)) / 2;
          const step = Math.round(Math.min(1, front * 0.7 + shimmer * 0.3 + near * 0.34) * 5) / 5;
          const alpha = edge ** 1.4 * (0.09 + step * (dark ? 0.44 : 0.34));
          context.fillStyle = `rgba(${inks[front > 0.7 ? 0 : front > 0.35 ? 1 : 2]}, ${alpha})`;
          context.fillRect(x, y, pitch - 3, pitch - 3);
        }
      }
    }

    function tick(time: number) {
      frame = 0;
      if (time - previous >= 32) {
        draw(time / 1000);
        previous = time;
      }
      if (!motion.matches && !document.hidden) frame = requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (motion.matches) {
        pointer = null;
        draw(5);
      } else if (!document.hidden) {
        frame = requestAnimationFrame(tick);
      }
    }

    function resize() {
      if (!canvas || !context) return;
      const bounds = canvas.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      bandHeight = Math.min(window.innerHeight * 0.55, 480);
      const scale = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      draw(motion.matches ? 5 : performance.now() / 1000);
    }

    function updateTheme() {
      dark = document.documentElement.classList.contains("dark");
      draw(motion.matches ? 5 : performance.now() / 1000);
    }

    function move(event: PointerEvent) {
      if (!canvas || motion.matches || event.pointerType !== "mouse") return;
      const bounds = canvas.getBoundingClientRect();
      pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    }

    function clearPointer() {
      pointer = null;
    }

    const size = new ResizeObserver(resize);
    size.observe(canvas);
    const theme = new MutationObserver(updateTheme);
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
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
      theme.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("resize", resize);
      window.removeEventListener("blur", clearPointer);
      document.documentElement.removeEventListener("pointerleave", clearPointer);
    };
  }, []);

  return <canvas ref={ref} className="pixel-band" aria-hidden="true" />;
}
