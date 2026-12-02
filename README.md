<div align="center">

# Rowgrain

**A clear first look at your data, right in your browser.**

[![Next.js](https://img.shields.io/badge/Next.js-App_Router-26211C?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-UI-149ECA?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Typed-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-Styling-087C91?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

[Explore a dataset](#quick-start) · [Features](#features) · [Configuration](#configuration)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/rowgrain-landing-dark.png">
  <img alt="Rowgrain landing page" src="docs/rowgrain-landing.png">
</picture>

## Overview

Rowgrain is a browser-based exploratory data analysis workspace. Drop in a dataset to check what’s missing, explore patterns across columns, and open the sampled rows behind a chart. Use **Agent Prompt** to turn the measured results into a handoff for your next analysis.

The data reader runs in a Web Worker in your browser. Rowgrain profiles the full file while keeping a compact preview of its first 20 rows and up to 40 columns. The analysis view distinguishes full-file counts from charts and observations based on that preview.

## Features

- **File import.** Open CSVs, the first sheet of an Excel workbook, or a ZIP containing a table or paired MNIST IDX files. Large archive imports show progress in the upload box.
- **Data quality.** Review missing values, inferred types, numeric ranges, exact duplicate rows, and rows with inconsistent field counts.
- **Charts.** Explore completeness, category frequency, distributions, trends, and numeric relationships. Rowgrain also recognizes datasets suited to funnel and radar charts.
- **Image gallery.** Browse ZIP images alongside their rows, open sampled images from chart selections, and review dimensions, aspect ratios, and possible near-duplicates.
- **Agent handoff.** When AI is configured, open **Agent Prompt** to generate a dataset-specific briefing and analysis plan with the complete column profiles, measured findings, and sample limitations attached.

Importing, profiling, and standard charts run in the browser. Rowgrain saves a compact preview to browser storage when available, so you can resume after a reload. Optional AI features send computed summaries and column names through server routes. Original dataset files and image pixels stay in the browser.

## Quick start

### Requirements

- Node.js 20.9 or later and npm

### Install and run

```bash
git clone https://github.com/gavin100305/csv-eda.git
cd csv-eda
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), choose a supported file, and start exploring. You can use local analysis without configuring an AI provider.

### Import limits

- **CSV and XLSX** files can be up to 50 MiB each.
- **ZIP** files can be up to 100 MiB. An archive may contain one CSV up to 512 MiB extracted or one XLSX up to 50 MiB extracted.
- **Bundled images** can be PNG, JPEG, or WebP files up to 8 MiB each. Use an `image_path` column with paths relative to the table, such as `images/photo.webp`.
- **MNIST ZIPs** can contain paired IDX image and label files for the training or test split, or both. Each extracted IDX file can be up to 64 MiB.

Use the first row for headers and save CSV files as UTF-8. The row and image previews cover the first 20 rows.

## Configuration

To enable AI chart recommendations and generated agent prompts, create a `.env.local` file in the repository root.

```dotenv
GROQ_API_KEY=your_key_here
```

The default model is `openai/gpt-oss-20b`. Set `GROQ_MODEL` to override it. Keep the key in a local environment file or your deployment’s secret store. Local profiling and standard charts are available without a key.

## Repository structure

```text
app/
├── api/             Optional server routes for chart plans and agent prompts
├── analysis/        Dataset summaries, charts, image review, and handoff context
├── bklit/           Local chart components and utilities
├── csv/             Upload flow, worker-based import, and file previews
├── page.tsx         Landing page and upload entry point
└── globals.css      App styles
public/              Static assets
docs/                Project documentation and README imagery
```

## Checks

Run lint and create a production build from the repository root.

```bash
npm run lint
npm run build
```

Run `npm start` to serve that build on port 3000.

## Author

Created by **Gavin Soares**.

[@gavin100305 on GitHub](https://github.com/gavin100305)
