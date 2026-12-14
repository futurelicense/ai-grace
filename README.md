# AI-GRACE

AI governance workspace with a persistent public-data ingestion pipeline and a synthetic deployment review workflow.

## Entry points

The public landing page opens at `/`. Its calls to action open the governance workspace at `/workspace`. The workspace logo returns to the homepage. Direct workspace links and browser refreshes are supported by both the standalone server and Vercel routing.

## Run

Requires Node.js 24 or newer.

```bash
npm install
cp .env.example .env
npm run dev
```

For the standalone built application:

```bash
npm run build
npm start
```

Open the printed loopback URL. The standalone server defaults to `http://127.0.0.1:4187`; set `PORT` to change it.

## Deploy to Vercel

`vercel.json` runs `npm run build:vercel`, which packages the app and the `/api/health`, `/api/policy` and `/api/brief` function in Vercel's Build Output format. Pushes to `main` deploy automatically. Set `HF_TOKEN` in the Vercel project settings to enable model-drafted briefs; the hosted API has no login, so anyone with the link can use it.

## Data pipeline

Open **Data & intelligence** from navigation or the dashboard, then sync each source:

- **Federal Register API:** latest 100 results for the exact phrase `"artificial intelligence"`, including metadata and supplied abstracts. This is a bounded research feed, not a complete corpus or full-text legal analysis.
- **GSA 2025 AI inventory:** complete published CSV from `https://www.gsa.gov/system/files/GSA-AI-use-case-inventory-2025.csv`. Dataset year and source fields are preserved; a recent sync does not mean the underlying inventory is recent.

Syncs fetch, validate, normalize, deduplicate, identify governance topics, suggest control mappings, and create a relevance-review queue. Every fetched response is stored as a snapshot with its retrieval URL, timestamp, and SHA-256 hash. Records link to their ingestion run, source fields, and original source URL. Download snapshots from run history or export filtered findings as JSON.

Processing uses explicit **keyword rules v1**, not an LLM. A mapping explains which keyword matched. It does not establish a legal obligation or prove a deployment control. Reviewers can mark records Relevant or Dismissed and must give a rationale. Changes to a record reopen its review while preserving prior review history. Repeated unchanged records retain reviews. Failed fetches or incompatible schemas preserve existing records and expose a retry action. Records absent from a later bounded feed are retained; they are not treated as withdrawn or deleted.

Sync is manual and runs in your browser: it fetches each source directly (both allow cross-origin requests) and keeps all pipeline state in `localStorage` (`ai-grace.pipeline.v1`), alongside the workspace. Keep the page open until a sync finishes; a sync interrupted by closing or reloading the page is marked Failed and can be retried. Data stays in this browser and profile only; it is not shared between devices or users, and clearing site data deletes it. Export findings to keep a copy. Source snapshots are kept for the latest 10 runs; if browser storage fills up, older snapshots are dropped first so records and reviews are preserved. Records are paginated ten per page. Run history displays the latest 20 runs; exports include all runs and matching records.

The workspace is single-user and has no authentication. Data-source reviews are recorded as local browser actions, not authenticated signatures.

## Deployment review

The dashboard separates public source findings from deployment release blockers. The synthetic deployment, manually entered evidence, evaluations, and release decisions remain in this browser's local storage. Relevance reviews do not automatically verify evidence, decide policy applicability, or authorize release. The release gate is deterministic and the decision remains human.

Set `HF_TOKEN` in `.env` for Hugging Face reviewer brief drafting. Without it, briefs fall back to the offline template. Only the fixed focus instruction is sent to the model; it does not process ingested source records or authorize release. Secrets are loaded by the server and are not bundled into the browser.

## Verification

```bash
npm test
npm run build
npm run lint
```

Pipeline tests use an in-memory key/value store and controlled upstream responses. They cover normalization, quoted CSV, quality checks, deduplication, source snapshots, persistence, changed-record reopening, failures, concurrent sync rejection, interrupted syncs, storage-quota handling, and stale review protection.
