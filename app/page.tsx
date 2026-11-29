import Link from "next/link";
import { ArrowUp, FileUp } from "lucide-react";
import { CsvWorkspace } from "./csv/csv-workspace";
import { FeatureDemo } from "./feature-demo";
import { LandingMotion } from "./landing-motion";
import { PixelBand } from "./pixel-band";
import { ThemeSwitch } from "./theme-switch";

export default function Home() {
  return (
    <div className="relative isolate min-h-svh overflow-clip">
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="page-pixels" aria-hidden="true" />
      <PixelBand />
      <LandingMotion />
      <header className="site-header page-wrap">
        <Link href="/" className="wordmark"><span className="brand-pixels" aria-hidden="true" />Rowgrain</Link>
        <ThemeSwitch />
      </header>
      <main id="main" className="page-wrap">
        <section className="hero" data-enter>
          <h1>Get to know<br />your dataset.</h1>
          <p>Save your AI tokens for the hard questions. Explore your data in the browser, then give your agent the context it needs.</p>
        </section>
        <CsvWorkspace />
        <section className="features" aria-labelledby="feature-title">
          <h2 id="feature-title">From first look to next step.</h2>
          <FeatureDemo />
        </section>
        <section className="closing" data-scroll-entry aria-labelledby="closing-title">
          <div className="closing-illustration" aria-hidden="true">
            <span className="closing-glint closing-glint-one" />
            <span className="closing-glint closing-glint-two" />
            <span className="closing-glint closing-glint-three" />
            <span className="closing-file"><FileUp size={28} strokeWidth={1.45} /></span>
          </div>
          <div className="closing-copy">
            <h2 id="closing-title">See what’s inside your data.</h2>
            <p>Drop in a CSV, Excel file, or ZIP and get a profile in your browser.</p>
          </div>
          <a href="#dataset" className="closing-action">
            Open a dataset <ArrowUp size={18} aria-hidden="true" />
          </a>
        </section>
      </main>
      <footer className="site-footer page-wrap">
        <span>Rowgrain</span>
        <span>Crafted by <a href="https://gavin-soares.vercel.app" target="_blank" rel="noopener noreferrer">Gavin</a>&apos;s agent</span>
      </footer>
    </div>
  );
}
