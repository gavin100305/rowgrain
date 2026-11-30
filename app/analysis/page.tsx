import type { Metadata } from "next";
import Link from "next/link";
import { PixelBand } from "../pixel-band";
import { ThemeSwitch } from "../theme-switch";
import { AnalysisWorkspace } from "./analysis-workspace";

export const metadata: Metadata = { title: "Dataset analysis · Rowgrain" };

export default function AnalysisPage() {
  return (
    <div className="relative isolate min-h-svh overflow-clip">
      <a className="skip-link" href="#analysis">Skip to analysis</a>
      <div className="page-pixels" aria-hidden="true" />
      <PixelBand showWave={false} />
      <header className="site-header page-wrap">
        <Link href="/" className="wordmark"><span className="brand-pixels" aria-hidden="true" />Rowgrain</Link>
        <ThemeSwitch />
      </header>
      <main id="analysis" className="page-wrap analysis-page">
        <AnalysisWorkspace />
      </main>
    </div>
  );
}
