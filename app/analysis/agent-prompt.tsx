"use client";

import { Check, ChevronDown, Clipboard, Code2, FileText, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import Markdown from "react-markdown";
import type { CsvPreview } from "../csv/preview";
import { buildAgentContext } from "./agent-context";

const manualCopy = "Select and copy the Markdown below.";
const generationError = "The prompt couldn’t be generated. Try again.";

export function AgentPrompt({ dataset }: { dataset: CsvPreview }) {
  const context = useMemo(() => buildAgentContext(dataset), [dataset]);
  const [draft, setDraft] = useState<{ opening: string; analysis: string } | null>(null);
  const [view, setView] = useState<"preview" | "source">("preview");
  const [showEvidence, setShowEvidence] = useState(false);
  const source = useRef<HTMLTextAreaElement>(null);
  const prompt = draft ? [draft.opening, "## Measured reference\n\n" + context.evidence, draft.analysis].join("\n\n") : "";
  const [generation, setGeneration] = useState(0);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function generate() {
      try {
        const response = await fetch("/api/agent-prompt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(context.summary),
          signal: controller.signal,
        });
        const result = await response.json().catch(() => null);
        if (controller.signal.aborted) return;
        if (!response.ok || typeof result?.opening !== "string" || typeof result?.analysis !== "string") {
          setError(generationError);
          setStatus("");
          return;
        }
        setDraft({ opening: result.opening, analysis: result.analysis });
      } catch {
        if (controller.signal.aborted) return;
        setError(generationError);
        setStatus("");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void generate();
    return () => controller.abort();
  }, [context, generation]);

  function regenerate() {
    setError("");
    setLoading(true);
    setStatus("");
    setGeneration((value) => value + 1);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus("Prompt copied.");
    } catch {
      setView("source");
      setStatus(manualCopy);
    }
  }

  useEffect(() => {
    if (view === "source" && status === manualCopy) {
      source.current?.focus();
      source.current?.select();
    }
  }, [status, view]);

  const copied = status === "Prompt copied.";
  return (
    <div className="agent-handoff">
      <header className="agent-handoff-header">
        <div>
          <h2>Agent handoff</h2>
          <p>Share the findings, evidence, and next steps from this dataset.</p>
        </div>
        <div className="agent-handoff-actions" aria-busy={loading}>
          {draft && (
            <button type="button" className="primary-upload" onClick={copy}>
              {copied ? <Check size={17} aria-hidden="true" /> : <Clipboard size={17} aria-hidden="true" />}
              {copied ? "Prompt copied" : "Copy prompt"}
            </button>
          )}
          {(draft || error) && (
            <button type="button" className="agent-regenerate" onClick={regenerate} disabled={loading}>
              <RefreshCw size={16} aria-hidden="true" />{loading ? "Refreshing…" : error ? "Try again" : "Regenerate"}
            </button>
          )}
        </div>
      </header>

      <div className="agent-handoff-layout">
        <section className="agent-document" aria-labelledby="agent-document-title" aria-busy={loading}>
          <div className="agent-document-bar">
            <h3 id="agent-document-title"><FileText size={17} aria-hidden="true" /> Prompt</h3>
            {draft && (
              <div className="agent-view-switch" role="group" aria-label="Prompt format">
                <button type="button" aria-pressed={view === "preview"} onClick={() => setView("preview")}>Preview</button>
                <button type="button" aria-pressed={view === "source"} onClick={() => setView("source")}><Code2 size={15} aria-hidden="true" /> Markdown</button>
              </div>
            )}
          </div>
          {status !== manualCopy && <span className="sr-only" role="status">{status}</span>}
          {status === manualCopy && <p className="agent-document-message" role="status">{manualCopy}</p>}
          {error && <p className="agent-document-message upload-error" role="alert">{error}</p>}
          {draft ? view === "source" ? (
            <textarea ref={source} className="agent-prompt-source" aria-label="Agent prompt Markdown" readOnly value={prompt} />
          ) : (
            <div className="agent-document-body">
              <PromptMarkdown>{draft.opening}</PromptMarkdown>
              <details className="agent-evidence" open={showEvidence} onToggle={(event) => setShowEvidence(event.currentTarget.open)}>
                <summary>Measured reference <ChevronDown size={17} aria-hidden="true" /></summary>
                {showEvidence && <div className="agent-evidence-body"><PromptMarkdown>{context.evidence}</PromptMarkdown></div>}
              </details>
              <PromptMarkdown>{draft.analysis}</PromptMarkdown>
            </div>
          ) : loading ? (
            <div className="agent-document-loading" role="status">
              <span className="brand-pixels" aria-hidden="true" />
              <p>Preparing your prompt…</p>
            </div>
          ) : null}
        </section>

        <aside className="agent-context" aria-labelledby="agent-context-title">
          <h3 id="agent-context-title">Dataset context</h3>
          <dl>
            <div><dt>Rows</dt><dd>{dataset.rowCount.toLocaleString()}</dd></div>
            <div><dt>Columns</dt><dd>{dataset.columnCount.toLocaleString()}</dd></div>
            <div><dt>Rows in preview</dt><dd>{dataset.rows.length.toLocaleString()}</dd></div>
          </dl>
          <p>The copied prompt includes the full column profiles and separates full-file findings from row-preview observations.</p>
        </aside>
      </div>
    </div>
  );
}

function PromptMarkdown({ children }: { children: string }) {
  return <Markdown skipHtml disallowedElements={["a", "img"]} unwrapDisallowed components={{
    h1: ({ children }) => <h4>{children}</h4>,
    h2: ({ children }) => <h5>{children}</h5>,
    h3: ({ children }) => <h6>{children}</h6>,
    h4: ({ children }) => <h6>{children}</h6>,
  }}>{children}</Markdown>;
}
