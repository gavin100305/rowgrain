import { chartKinds, type ChartKind } from "../../analysis/chart-data";

const catalog: Record<ChartKind, string> = {
  completeness: "Full-dataset donut comparing filled and missing cells.",
  coverage: "Full-dataset bar chart comparing the share of filled rows by column.",
  "row-checks": "Full-dataset bar chart comparing exact duplicate and uneven row counts.",
  schema: "Full-dataset donut counting columns by inferred type, including mixed and empty.",
  missing: "Full-dataset horizontal bar chart comparing the columns with the most missing cells.",
  makeup: "Full-column donut showing the proportion of blanks and each inferred type.",
  histogram: "Preview histogram of numeric values in the selected column.",
  frequency: "Preview frequency bars for the most common displayed values.",
  timeline: "Preview line chart counting records over the time span.",
  scatter: "Scatter plot comparing paired values from two numeric columns.",
  radar: "Radar chart comparing a small set of labeled rows across independently scaled metrics.",
  funnel: "Full dataset funnel showing an ordered progression of non-increasing stage counts.",
};

export async function POST(request: Request) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return Response.json({ error: "AI recommendations are not configured." }, { status: 503 });
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response(null, { status: 403 });

  try {
    const length = Number(request.headers.get("content-length"));
    if (length > 5000) return new Response(null, { status: 413 });
    const body = await request.text();
    if (body.length > 5000) return new Response(null, { status: 413 });
    let input;
    try { input = JSON.parse(body); } catch { return new Response(null, { status: 400 }); }
    const { charts, facts, rows, columns, numeric, missing, mixed, duplicates, uneven,
      distinctPreview, sampleRows, numericSample, observedDates } = input ?? {};
    const datasetSummary = { rows, columns, numeric, missing, mixed, duplicates, uneven,
      distinctPreview, sampleRows, numericSample, observedDates };
    const counts = Object.values(datasetSummary);
    if (!counts.every((value) => Number.isSafeInteger(value) && value >= 0) ||
      !Array.isArray(charts) || !charts.length || charts.length > chartKinds.length ||
      !charts.every((kind) => chartKinds.includes(kind)) ||
      !Array.isArray(facts) || facts.length > 11 ||
      !facts.every((id) => typeof id === "string" && /^(coverage|mixed|range|missing|duplicates|uneven|frequency|timeline|median|dimensions|filled|funnel)$/.test(id))) {
      return new Response(null, { status: 400 });
    }
    const result = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
        temperature: 0.2,
        max_completion_tokens: 1000,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: 'Choose the most useful exploratory charts for the dataset. Aim for complementary views instead of repeating measures. The catalog describes every supported chart. Only choose chart IDs in availableCharts, and prioritize charts based on full data if the preview is thin. Return at least five distinct charts if available, or all available charts if fewer than five. Return at most seven. Include timeline and funnel when available. Choose up to three fact IDs from availableFacts, ordered by usefulness. Reply only with JSON {"charts":["chart id"],"facts":["fact id"]}. The client renders exact computed findings.' },
          { role: "user", content: JSON.stringify({ catalog, availableCharts: charts, availableFacts: facts, datasetSummary }) },
        ],
      }),
    });
    if (!result.ok) return new Response(null, { status: 502 });
    const response = await result.json();
    const plan = JSON.parse(response.choices?.[0]?.message?.content ?? "{}");
    const valid = (value: unknown, allowed: string[]) => Array.isArray(value)
      ? [...new Set(value.filter((id): id is string => typeof id === "string" && allowed.includes(id)))]
      : [];
    const ordered = valid(plan.charts, charts);
    if (!ordered.length) return new Response(null, { status: 502 });
    const minimum = Math.min(5, new Set(charts).size);
    const selected = [...new Set([...ordered, ...charts])].slice(0, Math.max(minimum, Math.min(7, ordered.length)));
    return Response.json({ charts: selected, facts: valid(plan.facts, facts).slice(0, 3) });
  } catch {
    return new Response(null, { status: 502 });
  }
}
