import { PixelBand } from "./pixel-band";
import { ThemeSwitch } from "./theme-switch";

export default function Home() {
  return (
    <div className="relative isolate min-h-svh overflow-clip">
      <PixelBand />
      <main className="mx-auto max-w-5xl px-6 pb-20 sm:px-12">
        <header className="flex items-center justify-between gap-4 border-b border-border py-5">
          <span className="font-semibold">CSV EDA</span>
          <ThemeSwitch />
        </header>

        <section className="max-w-2xl pt-20 sm:pt-28">
          <h1 className="text-[clamp(3rem,7vw,5.5rem)] leading-none">
            Know your data before you train.
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-muted-foreground sm:text-lg">
            A workspace for exploring CSVs, checking data quality, and building charts.
          </p>
          <div aria-hidden="true" className="mt-9 flex gap-1.5">
            <span className="h-1 w-9 rounded-full bg-chart-1" />
            <span className="h-1 w-9 rounded-full bg-chart-2" />
            <span className="h-1 w-9 rounded-full bg-chart-3" />
            <span className="h-1 w-9 rounded-full bg-chart-4" />
            <span className="h-1 w-9 rounded-full bg-chart-5" />
          </div>
          <p className="mt-6 text-sm text-muted-foreground">Theme preview · Dataset analysis is coming next.</p>
        </section>
      </main>
    </div>
  );
}
