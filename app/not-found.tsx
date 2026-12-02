import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ThemeSwitch } from "./theme-switch";

export const metadata: Metadata = {
  title: "Page not found | Rowgrain",
};

const digits = ["101101111001001", "111101101101111", "101101111001001"];

export default function NotFound() {
  return (
    <div className="missing-page relative isolate min-h-svh overflow-clip">
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="page-pixels" aria-hidden="true" />
      <header className="site-header page-wrap">
        <Link href="/" className="wordmark">
          <span className="brand-pixels" aria-hidden="true" />
          Rowgrain
        </Link>
        <ThemeSwitch />
      </header>
      <main id="main" className="missing-main page-wrap">
        <div className="missing-code" aria-hidden="true">
          {digits.map((digit, index) => (
            <span className="missing-digit" key={index}>
              {Array.from(digit, (pixel, cell) => <span key={cell} data-filled={pixel === "1"} />)}
            </span>
          ))}
        </div>
        <h1><span className="sr-only">404. </span>Page not found.</h1>
        <p>The link may be out of date. Head back home to open a dataset or resume your analysis.</p>
        <Link href="/" className="missing-home">
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Rowgrain
        </Link>
      </main>
    </div>
  );
}
