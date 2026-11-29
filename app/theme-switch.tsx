"use client";

import { useTheme } from "next-themes";
import { flushSync } from "react-dom";
import { useRef } from "react";

function pixelRipple(x: number, y: number, width: number, height: number): Keyframe[] {
  const pitch = width < 640 ? 12 : 16;
  const rows = Math.ceil(height / pitch);
  const end = Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) + pitch * 2;

  function outline(radius: number) {
    const left: string[] = [];
    const right: string[] = [];

    // Two corners per row keep each edge square as the circle expands.
    for (let row = 0; row < rows; row++) {
      const top = row * pitch;
      const distance = Math.abs(top + pitch / 2 - y);
      const reach = distance < radius ? Math.sqrt(radius ** 2 - distance ** 2) : 0;
      const start = reach ? Math.floor((x - reach) / pitch) * pitch : x;
      const finish = reach ? Math.ceil((x + reach) / pitch) * pitch : x;
      left.push(`${start}px ${top}px`, `${start}px ${top + pitch}px`);
      right.push(`${finish}px ${top}px`, `${finish}px ${top + pitch}px`);
    }
    return `polygon(${left.concat(right.reverse()).join(", ")})`;
  }

  return Array.from({ length: 45 }, (_, index) => {
    const progress = index / 44;
    const distance = progress ** 1.18 * (2.18 - 1.18 * progress);
    return { clipPath: outline(end * distance) };
  });
}

export function ThemeSwitch() {
  const { setTheme } = useTheme();
  const active = useRef<ViewTransition | null>(null);

  function switchTheme(theme: "light" | "dark", button: HTMLButtonElement) {
    const root = document.documentElement;
    if (root.classList.contains(theme) && !active.current) {
      setTheme(theme);
      return;
    }

    if (active.current || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      active.current?.skipTransition();
      active.current = null;
      clearRipple();
      setTheme(theme);
      return;
    }

    const { left, top, width, height } = button.getBoundingClientRect();
    function clearRipple() {
      delete root.dataset.themeRipple;
    }

    const x = left + width / 2;
    const y = top + height / 2;
    const frames = pixelRipple(x, y, innerWidth, innerHeight);
    root.dataset.themeRipple = "";
    const transition = document.startViewTransition(() => {
      // A superseded transition still runs its update callback.
      if (active.current !== transition) return;
      flushSync(() => setTheme(theme));
    });
    active.current = transition;

    void transition.ready.then(() => {
      root.animate(frames, {
        duration: 1900,
        fill: "both",
        pseudoElement: "::view-transition-new(root)",
      });
    }).catch(() => transition.skipTransition());

    function cleanUp() {
      if (active.current !== transition) return;
      active.current = null;
      clearRipple();
    }
    void transition.finished.then(cleanUp, cleanUp);
  }

  return (
    <div role="group" aria-label="Appearance" className="flex gap-1 rounded-lg border border-border bg-card p-1 text-sm">
      <button
        type="button"
        onClick={(event) => switchTheme("light", event.currentTarget)}
        className="min-h-11 cursor-pointer rounded-md bg-secondary px-3 py-1.5 dark:bg-transparent dark:text-muted-foreground dark:hover:bg-secondary"
      >
        Light
      </button>
      <button
        type="button"
        onClick={(event) => switchTheme("dark", event.currentTarget)}
        className="min-h-11 cursor-pointer rounded-md px-3 py-1.5 text-muted-foreground hover:bg-secondary dark:bg-secondary dark:text-foreground"
      >
        Dark
      </button>
    </div>
  );
}
