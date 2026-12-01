"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CsvPreview } from "../csv/preview";
import { buildAgentContext, formatAgentPrompt, type AgentGuidance } from "./agent-context";

export function AgentPrompt({ dataset }: { dataset: CsvPreview }) {
  const context = useMemo(() => buildAgentContext(dataset), [dataset]);
  const [guidance, setGuidance] = useState<AgentGuidance | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const prompt = formatAgentPrompt(context, guidance);

  useEffect(() => () => request.current?.abort(), []);

  async function generate() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError("");
    setLoading(true);
    setStatus("Generating guidance with Groq…");
    try {
      const response = await fetch("/api/agent-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(context.groq),
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.guidance) {
        setError(result?.error ?? "Groq guidance is unavailable. You can still copy the Rowgrain context.");
        setStatus("");
        return;
      }
      setGuidance(result.guidance);
      setStatus("Groq guidance added. The prompt is ready to copy.");
    } catch {
      if (controller.signal.aborted) return;
      setError("Groq guidance is unavailable. You can still copy the Rowgrain context.");
      setStatus("");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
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
      <p>Add an analysis plan to Rowgrain’s measured findings and complete column profiles.</p>
      <p>Groq receives column names and summary statistics. Dataset files, full rows, and images stay in your browser.</p>
      <div className="analysis-controls">
        <button type="button" className="primary-upload" disabled={loading} onClick={generate}>
          {loading ? "Generating…" : guidance ? "Regenerate with Groq" : "Generate with Groq"}
        </button>
        <button type="button" className="analysis-text-action" onClick={copy}>Copy agent prompt</button>
        <p role="status">{status}</p>
      </div>
      {error && <p role="alert" className="upload-error">{error}</p>}
      <textarea className="analysis-prompt" aria-label="Agent prompt" readOnly value={prompt} onFocus={(event) => event.currentTarget.select()} />
    </>
  );
}
