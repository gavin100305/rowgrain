"use client";

import { useEffect, useMemo, useState } from "react";
import type { CsvPreview } from "../csv/preview";
import { buildAgentContext } from "./agent-context";

const generationError = "The prompt couldn’t be generated. Try again.";

export function AgentPrompt({ dataset }: { dataset: CsvPreview }) {
  const context = useMemo(() => buildAgentContext(dataset), [dataset]);
  const [prompt, setPrompt] = useState("");
  const [generation, setGeneration] = useState(0);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("Generating your dataset prompt…");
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
        setPrompt([result.opening, "## Measured reference\n\n" + context.evidence, result.analysis].join("\n\n"));
        setStatus("Your prompt is ready to copy.");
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
    setStatus("Generating your dataset prompt…");
    setGeneration((value) => value + 1);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus("Prompt copied.");
    } catch {
      setStatus("Select and copy the prompt from the text box.");
    }
  }

  return (
    <>
      <h2>Share the analysis with your agent</h2>
      <p>Copy a dataset-specific handoff with measured findings, caveats, and a plan for the next analysis.</p>
      <div className="analysis-controls" aria-busy={loading}>
        {prompt && <button type="button" className="primary-upload" disabled={loading} onClick={copy}>Copy agent prompt</button>}
        {!loading && (prompt || error) && (
          <button type="button" className={prompt ? "analysis-text-action" : "primary-upload"} onClick={regenerate}>
            {error ? "Try again" : "Regenerate prompt"}
          </button>
        )}
      </div>
      <p role="status">{status}</p>
      {error && <p role="alert" className="upload-error">{error}</p>}
      {prompt && <textarea className="analysis-prompt" aria-label="Agent prompt" readOnly value={prompt} onFocus={(event) => event.currentTarget.select()} />}
    </>
  );
}
