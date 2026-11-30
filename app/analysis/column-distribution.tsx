import type { CsvPreview } from "../csv/preview";

const numberPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const formatValue = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 6 });
const formatShare = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });

export function ColumnDistribution({ dataset, index }: { dataset: CsvPreview; index: number }) {
  const values = dataset.rows.map((row) => row[index]?.trim()).filter((value): value is string => !!value);
  const column = dataset.columns[index];
  if (!values.length) return (
    <section className="dataset-distribution">
      <h3>Value distribution</h3>
      <p>{index >= dataset.headers.length
        ? "This column is outside the saved row sample."
        : "There are no filled values for this column in the row sample."}</p>
    </section>
  );

  const numeric = column.types.number === column.present;
  const numbers = numeric ? values.filter((value) => numberPattern.test(value)).map(Number).filter(Number.isFinite).sort((a, b) => a - b) : [];
  const median = numbers.length ? numbers[Math.floor((numbers.length - 1) / 2)] / 2 + numbers[Math.floor(numbers.length / 2)] / 2 : null;
  const bins: { label: string; count: number }[] = [];

  if (numeric) {
    if (numbers.length) {
      const min = numbers[0];
      const max = numbers[numbers.length - 1];
      const size = min === max ? 1 : Math.min(6, Math.ceil(Math.sqrt(numbers.length)));
      const edges = Array.from({ length: size + 1 }, (_, i) => min * (1 - i / size) + max * (i / size));
      for (let i = 0; i < size; i++) {
        const last = i === size - 1;
        bins.push({
          label: size === 1 ? formatValue.format(min) : `${formatValue.format(edges[i])} to ${formatValue.format(edges[i + 1])}`,
          count: numbers.filter((value) => value >= edges[i] && (last ? value <= edges[i + 1] : value < edges[i + 1])).length,
        });
      }
    }
  } else {
    const frequencies = new Map<string, number>();
    for (const value of values) frequencies.set(value, (frequencies.get(value) ?? 0) + 1);
    for (const [label, count] of [...frequencies].sort((a, b) => b[1] - a[1]).slice(0, 5)) bins.push({ label, count });
  }

  const total = numeric ? numbers.length : values.length;
  return (
    <section className="dataset-distribution" aria-labelledby="dataset-distribution-title">
      <div className="dataset-card-heading">
        <div><h3 id="dataset-distribution-title">{numeric ? "Numeric distribution" : "Most frequent values"}</h3>
          <p>{total.toLocaleString()} {numeric ? "numeric" : "filled"} values from the first {dataset.rows.length.toLocaleString()} rows.</p></div>
        {median !== null && <span className="dataset-median">Sample median <strong>{formatValue.format(median)}</strong></span>}
      </div>
      {bins.length > 0 ? (
        <ul className="dataset-distribution-list">
          {bins.map(({ label, count }, position) => (
            <li key={position}>
              <span>{label}</span>
              <span className="quality-column-track" aria-hidden="true"><span style={{ width: `${count / total * 100}%` }} /></span>
              <strong>{count} <small>· {formatShare.format(count / total)}</small></strong>
            </li>
          ))}
        </ul>
      ) : <p>No numeric values are available in the preview.</p>}
    </section>
  );
}
