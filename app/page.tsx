import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CsvWorkspace } from "./csv/csv-workspace";
import { FeatureDemo } from "./feature-demo";
import { LandingMotion } from "./landing-motion";
import { PixelBand } from "./pixel-band";
import { ThemeSwitch } from "./theme-switch";

export default function Home() {
  return (
    <div className="landing relative isolate min-h-svh overflow-clip">
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="page-pixels" aria-hidden="true" />
      <PixelBand />
      <LandingMotion />
      <header className="site-header page-wrap">
        <Link href="/" className="wordmark">
          <span className="brand-pixels" aria-hidden="true">
            <i /><i /><i /><i /><i /><i />
          </span>
          <span>Rowgrain</span>
        </Link>
        <ThemeSwitch />
      </header>
      <main id="main" className="page-wrap">
        <section className="hero">
          <h1>
            <span>Get to know</span>{" "}
            <span>your dataset.</span>
          </h1>
          <p>Save your AI tokens for the hard questions. Explore your data in the browser, then give your agent the context it needs.</p>
        </section>
        <CsvWorkspace />
        <section className="features" aria-labelledby="feature-title">
          <h2 id="feature-title">From first look to next step.</h2>
          <FeatureDemo />
        </section>
        <section className="closing" data-scroll-entry aria-labelledby="closing-title">
          <a href="#dataset" className="closing-action" aria-labelledby="closing-title" aria-describedby="closing-description">
            <span className="brand-pixels" aria-hidden="true" />
            <div className="closing-copy">
              <h2 id="closing-title">Open a dataset</h2>
              <p id="closing-description">Explore CSV, Excel, or ZIP files privately in your browser.</p>
            </div>
            <ArrowUpRight aria-hidden="true" />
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
