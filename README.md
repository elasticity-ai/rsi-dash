# RSI dashboard

[Open the dashboard](https://elasticity-ai.github.io/rsi-dash/) · [Read the paper](https://elasticity.institute/rsi-paper.pdf)

Explore AI research feedback and compare pacing policies using two models adapted from Cunningham et al., *The Economics of Recursive Self-Improvement* (July 2026). These are illustrative scenarios. Only the historical ECI levels are observed.

The simple model feeds labor, experiment compute and deployed capabilities directly into algorithmic improvements. The extended model includes a research aggregator, inference compute, training compute and data. In both, improvements accumulate into algorithmic efficiency. The **Defaults, equations and sources** section describes the assumptions. **Copy link** preserves a scenario and **CSV** exports both paths.

## Local development

Serve this directory with `python3 -m http.server 3001` and open the root page. Run `node --test tests/rsi.test.mjs` with Node 24. GitHub Pages serves the root of `main` without a build step. D3 and Observable Plot load from jsDelivr.

## Data

These extracts were taken from [Panelbeater at e2988f3](https://github.com/tecunningham/panelbeater/tree/e2988f3/datasets) on migration. The dashboard uses local CSVs and does not require Panelbeater to be running.

- [Epoch AI, Epoch Capabilities Index](https://epoch.ai/benchmarks/eci), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), snapshot dated December 14, 2026. `data/openai-eci.csv` selects OpenAI rows from `eci-frontier/models.csv`. The dashboard retains the best score to date for each month. To update it, replace the CSV with a consistent snapshot using the same columns. Epoch refits historical scores when it updates the index.
- Ho & Whitfill, Epoch AI R&D data. Selected 2024 and 2025 values from [staff reports](https://github.com/parkerwhitfill/epoch_RRD/blob/main/data/ai_companies/ai_companies_staff_reports.csv) and [estimated R&D compute](https://github.com/parkerwhitfill/epoch_RRD/blob/main/data/openai_rd_spend_flops.csv) justify the rounded input defaults. Total staff and R&D compute are proxies for research labor and experiment compute.
