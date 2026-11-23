# AI-GRACE

AI governance workspace with a persistent public-data ingestion pipeline and a synthetic deployment review workflow.

## Run

Requires Node.js 24 or newer (uses built-in SQLite).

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

Open the printed loopback URL. The standalone server defaults to `http://127.0.0.1:4187`; set `PORT` to change it. Behind an outbound proxy, run `node --use-env-proxy dist-server/start.mjs` or set `NODE_USE_ENV_PROXY=1`.

## Data pipeline

Open **Data & intelligence** from navigation or the dashboard, then sync each source:

- **Federal Register API:** latest 100 results for the exact phrase `"artificial intelligence"`, including metadata and supplied abstracts. This is a bounded research feed, not a complete corpus or full-text legal analysis.
- **GSA 2025 AI inventory:** complete published CSV from `https://www.gsa.gov/system/files/GSA-AI-use-case-inventory-2025.csv`. Dataset year and source fields are preserved; a recent sync does not mean the underlying inventory is recent.

Syncs fetch, validate, normalize, deduplicate, identify governance topics, suggest control mappings, and create a relevance-review queue. Every fetched response is stored as an immutable snapshot with its retrieval URL, timestamp, and SHA-256 hash. Records link to their ingestion run, source fields, and original source URL. Download snapshots from run history or export filtered findings as JSON.

Processing uses explicit **keyword rules v1**, not an LLM. A mapping explains which keyword matched. It does not establish a legal obligation or prove a deployment control. Reviewers can mark records Relevant or Dismissed and must give a rationale. Changes to a record reopen its review while preserving prior review history. Repeated unchanged records retain reviews. Failed fetches or incompatible schemas preserve existing records and expose a retry action. Records absent from a later bounded feed are retained; they are not treated as withdrawn or deleted.

Sync is manual and runs on the server after the request is accepted. Closing the browser does not stop it; stopping the server does. Interrupted jobs are marked Failed on restart and can be retried. Run one application server per database. SQLite state and source snapshots live in ignored `.data/pipeline.sqlite` (WAL files may accompany it). Standalone deployments can set `AI_GRACE_DATA_DIR` to a persistent directory. The browser polls active state every two seconds. Records are paginated ten per page. Run history displays the latest 20 runs; exports include all runs and matching records.

The server is a local, single-user implementation bound to loopback. Shared hosting needs authentication, server-enforced authorization, reviewer identities, a job worker/scheduler, and appropriate persistent storage configuration before external exposure. Data-source reviews are recorded as local operator actions, not authenticated signatures. The original demo role selector does not secure the ingestion API.

## Deployment review

The dashboard separates public source findings from deployment release blockers. The synthetic deployment, manually entered evidence, evaluations, and release decisions remain in this browser's local storage. Relevance reviews do not automatically verify evidence, decide policy applicability, or authorize release. The release gate is deterministic and the decision remains human.

Set `HF_TOKEN` in `.env` for Hugging Face reviewer brief drafting. Without it, briefs fall back to the offline template. Only the fixed focus instruction is sent to the model; it does not process ingested source records or authorize release. Secrets are loaded by the server and are not bundled into the browser.

## Verification

```bash
npm test
npm run build
npm run lint
```

Pipeline tests use isolated SQLite stores and controlled upstream responses. They cover normalization, quoted CSV, quality checks, deduplication, source snapshots, persistence, changed-record reopening, failures, concurrent sync rejection, and stale review protection.
