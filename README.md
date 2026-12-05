# Tax-Lot Accounting & Capital Gains Optimizer

Deterministic client-side tax-lot accounting engine and capital gains optimizer built with React, TypeScript, Vite, and Tailwind CSS v4.

## Features

- **Multi-Method Lot Matching (`src/engine/taxLotEngine.ts`)**: Runs **FIFO**, **LIFO**, and **HIFO** (Highest-In, First-Out) across multi-asset trade histories (`NVDA`, `AAPL`, `MSFT`, `BTC-USD`, etc.) with fractional share support.
- **Holding Period Classification**: Automatically classifies realized disposals as **Short-Term** ($\le 365$ days) or **Long-Term** ($> 365$ days) with configurable tax rates.
- **30-Day Wash-Sale Detection (IRS §1091)**: Detects loss sales within $\pm 30$ calendar days of a replacement purchase of the same symbol, disallows the proportional loss, and adjusts the replacement lot's cost basis per share.
- **Interactive Audit & CSV Workflow**: Side-by-side method comparison cards (`tabular-nums`), realized gains & wash-sale audit log, open tax-lots inventory, manual trade entry, CSV upload, and RFC-4180 CSV export.

## Development & Build

```bash
npm install
npm run dev
npm run build
```
