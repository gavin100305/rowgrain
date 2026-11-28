"use client";

import { useTheme } from "next-themes";

export function ThemeSwitch() {
  const { setTheme } = useTheme();

  return (
    <div role="group" aria-label="Appearance" className="flex gap-1 rounded-lg border border-border bg-card p-1 text-sm">
      <button
        type="button"
        onClick={() => setTheme("light")}
        className="cursor-pointer rounded-md bg-secondary px-3 py-1.5 dark:bg-transparent dark:text-muted-foreground dark:hover:bg-secondary"
      >
        Light
      </button>
      <button
        type="button"
        onClick={() => setTheme("dark")}
        className="cursor-pointer rounded-md px-3 py-1.5 text-muted-foreground hover:bg-secondary dark:bg-secondary dark:text-foreground"
      >
        Dark
      </button>
    </div>
  );
}
