import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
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
          <div className="closing-pixels" aria-hidden="true" />
          <div className="closing-copy">
            <h2 id="closing-title">Start with a file.</h2>
            <p>Get a first look at your data right in your browser.</p>
            <a href="#dataset" className="closing-action">Open a dataset <ArrowUpRight size={18} aria-hidden="true" /></a>
          </div>
        </section>
      </main>
      <footer className="site-footer page-wrap">
        <span>Rowgrain</span>
        <span>Crafted by <a href="https://gavin-soares.vercel.app" target="_blank" rel="noopener noreferrer">Gavin</a>&apos;s agent</span>
      </footer>
    </div>
  );
}
