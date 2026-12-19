# Hackathon & Technical Interview Preparation

---

## 1. Elevator Pitches

### 30-Second Introduction
> "Insightrix AI is an AI-powered Customer Feedback Intelligence Agent that closes the loop between what customers complain about and whether product fixes actually worked. Instead of analyzing tickets in isolation, Insightrix AI uses **Hindsight** to retain product-isolated feedback memories across months, **SQLite** for exact counts, **Groq + Ollama** for structured classification, and runs **Before-and-After Impact Analysis** on shipped decisions—with strict correlation-versus-causation guardrails."

### 1-Minute Explanation
> "Businesses drown in scattered support tickets, reviews, surveys, and feature requests. Ordinary dashboards show charts without connecting root causes across time, and ordinary RAG chatbots mix up products and hallucinate statistics.
> Insightrix AI solves this with a continuous **Feedback-to-Impact Memory Loop**. Every feedback record is deduplicated via SHA-256, enriched using same-product Hindsight Recall, classified by Groq (`openai/gpt-oss-120b`) with local Ollama fallback, stored in SQLite for deterministic math, and retained in Hindsight with strict `product_<slug>` tags. From there, Issue Explorer and Ask Insightrix AI use Hindsight Reflect to link Jan–Mar complaints into a prioritized AI Roadmap. When teams promote an item to a Product Decision and upload post-release feedback, Impact Analysis compares before-and-after SQL metrics alongside Hindsight longitudinal reflection to evaluate whether satisfaction genuinely shifted."

### 3-Minute Technical Walkthrough
> "Let's trace the architecture (`frontend/` -> `backend/` -> `SQLite` / `Hindsight` / `Groq` / `Ollama`):
> 1. **UI Layer:** A 10-page React 18 + Tailwind + Recharts + Lucide SPA (`App.jsx`, `api/client.js`, custom `MarkdownProse` and `AIProgressPanel`) proxied via Vite to FastAPI.
> 2. **Deterministic Truth in SQLite:** 8 relational tables (`feedback_records`, `recommendations`, `decisions`, `impact_reports`, etc.) compute 100% of counts, averages, monthly bars, and before/after percentages so LLMs never invent numbers.
> 3. **Longitudinal Memory in Hindsight (`hindsight_service.py`):** Runs `Retain`, `Recall` (TEMPR search with semantic, BM25, temporal, graph, and cross-encoder reranking), and `Reflect` over a `clouddesk-feedback-intelligence` bank. Every memory is tagged with `product_<slug>` and queried using `tags_match='all_strict'` plus Python post-filtering (`_matches_product_scope`)—guaranteeing zero cross-product leaks.
> 4. **Zero-Budget Inference & Resilience:** Insightrix AI runs Groq free tier (`8,000 TPM`) for classification and synthesis with automatic fallback to local GPU Ollama (`qwen2.5:1.5b`). Hindsight Docker runs on local Ollama GPU (`NUM_CTX=16384`, `MAX_ITERATIONS=2`) to avoid Groq TPM bottlenecks, with pre-recall context scoping, hierarchical batch-Reflect fallback on token limits, Postgres UUID-to-feedback-ID resolution, and strict HTTP `503` error reporting if Hindsight goes offline."

---

## 2. Strongest Differentiating Feature

**Before-and-After Decision Impact Analysis grounded in Hindsight Memory + SQLite Determinism + Correlation vs. Causation Guardrails:** Most hackathon apps stop at "summarize reviews" or "chat with PDFs." Insightrix AI tracks specific **Product Decisions (`DEC-001`)** linked to prior complaints (`CD-0120`), waits for post-release feedback, computes exact before/after SQL deltas on that isolated `product_name` and `product_area`, uses Hindsight `Recall` & `Reflect` to contrast pre-fix vs post-fix memories, and refuses to claim improvement when sample sizes are small (`insufficient_data`) or equate temporal correlation with causal telemetry.

---

## 3. 30 Likely Hackathon Judge Questions & Answers

1. **Why is Hindsight mandatory here instead of plain SQLite?** SQLite handles exact filtering and counting, while Hindsight provides semantic, entity-graph, and temporal `Recall` + multi-step `Reflect` across months of differently worded feedback.
2. **Did you fake Hindsight with SQLite or a mock array?** No. `HindsightService` uses the official `hindsight-client` (`acreate_bank`, `aretain`, `aretain_batch`, `arecall`, `areflect`, `alist_memories`) connected to Docker `ghcr.io/vectorize-io/hindsight:latest`. Disconnecting Hindsight makes memory routes return HTTP `503` (verified in `test_hindsight_unavailable_never_fakes_memory`).
3. **Can judges inspect Hindsight actually working?** Yes—**Memory Explorer** shows live `Retain`/`Recall`/`Reflect` counts, success rates, bank memories (`241` units), audit trail latencies, and an interactive Recall/Reflect console.
4. **How do you prevent CloudDesk Billing feedback from leaking into CloudDesk Analytics?** Three layers: `product_<slug>` write tags, `tags_match='all_strict'` on Recall/Reflect queries, and Python `_matches_product_scope` filtering.
5. **What happens if your LLM invents fake percentages?** Prompts forbid inventing stats; all KPIs, charts, and impact verdicts are computed in SQLite Python endpoints (`analytics.py`, `impact_service.py`), while LLMs only interpret pre-computed context.
6. **How do you prevent claiming a fix "caused" an improvement?** `ImpactService.analyze_decision_impact` checks sample sizes (`< 3` -> `insufficient_data`), computes exact before/after deltas, and always outputs a dedicated **Correlation vs. Causation Assessment** card.
7. **Is CloudDesk real data?** No, all 175 CloudDesk records are explicitly labeled synthetic **DEMO DATA** (`is_synthetic=true`).
8. **How much does it cost to run?** `₹0`. Open-source Hindsight Docker + local Ollama GPU + Groq free tier + SQLite + MIT open-source stack.
9. **Can this switch to Hindsight Cloud?** Yes—setting `HINDSIGHT_BASE_URL=https://api.hindsight.vectorize.io` and `HINDSIGHT_API_KEY` in `.env` uses Hindsight Cloud (`render.yaml` is pre-configured for this).
10. **What about Band AI Desktop?** Documented in `docs/HACKATHON_COMPLIANCE.md`; kept strictly honest as a manual participant workflow without fabricated runtime hooks.
11. **How do you handle duplicate CSV uploads?** Normalized SHA-256 `content_hash` + `id` uniqueness in SQLite (`feedback_records`), preventing duplicate inserts and skipping redundant Retain calls.
12. **How do you trace AI claims back to real customers?** Every complaint, recommendation, Ask Insightrix AI answer, and Impact Report carries clickable feedback IDs (`CD-0120`) opening `FeedbackDetailModal` with the original quote and recalled Hindsight context.
13. **Why did some Hindsight Reflect citations originally show UUIDs?** Hindsight's LLM occasionally emitted internal Postgres fact UUIDs; `_parse_reflect_payload` maps fact `id` -> `document_id` so the UI displays `CD-xxxx`.
14. **How does Insightrix AI separate AI guesses from approved company work?** Recommendations carry `source_origin='ai_inferred'` and statuses (`Suggested by AI` -> `Approved`); only explicit promotion creates a tracked **Product Decision** (`DEC-*`).
15. **What if no feedback arrived after a decision yet (like `DEC-002`)?** `ImpactService` detects `after_count == 0`, summarizes only the pre-decision baseline, marks verdict `insufficient_data`, and shows `No data` + an explanatory banner in UI.
16. **How do you handle Groq rate limits?** `LLMService` automatically falls back from `openai/gpt-oss-120b` to `qwen/qwen3.8-27b` and then local Ollama (`qwen2.5:1.5b`).
17. **What happens during a 15–20s AI operation in the UI?** `AIProgressPanel` displays an animated 4-stage pipeline, live elapsed seconds timer, and shimmer skeleton cards.
18. **How do you handle unassigned products?** Feedback without a clear product lands under `Unassigned` and still appears in Company Dashboard without polluting named product dashboards.
19. **Does data persist across restarts?** Yes—app data persists in `backend/echomind.db` (SQLite WAL) and Hindsight memories persist in Docker volume `hindsight_pg0`.
20. **How did you cut Reflect/Roadmap latencies 3x–5x?** Switched Hindsight to `qwen2.5:1.5b` on CUDA GPU, increased `NUM_CTX=16384` + `MAX_ITERATIONS=2`, used pre-recall context injection, switched Roadmap to parallel Recall, and removed timeout retry loops.
21. **What if `Reflect` still exceeds token limits?** `reflect_memories` triggers hierarchical batch Reflect fallback: splits recalled memories into batches of 4, runs `areflect` per batch, and combines via a final `areflect`.
22. **Can CSV rows skip AI classification for speed?** Yes, the UI provides an **AI Classification Budget** selector (`10`, `5`, `25`, or `0` Heuristic only) plus **Sync Pending Records to Hindsight**.
23. **How do you distinguish new feature requests from bug fixes?** `RecommendationService` classifies `kind` into `existing_feature_improvement` vs `new_feature_proposal` and displays separate sections in AI Roadmap.
24. **How do cross-product issues work when each product has different UI areas?** `analytics.py` aggregates shared `product_area`s AND shared negative/request `category` labels (`Bug`, `Feature Request`) across >= 2 products.
25. **What if Hindsight cites a feedback ID deleted from SQLite?** `App.jsx` catches the `404` on `/api/feedback/{id}` and falls back to `/api/memory/bank` to show a `Hindsight Bank Reference` modal cleanly.
26. **Does frontend ever see API keys?** Never—`GROQ_API_KEY` and `HINDSIGHT_API_KEY` exist only in backend `.env`, and `/api/status` returns masked values (`gsk_...xxxx`).
27. **Can teams edit outcomes after shipping a decision?** Yes—**Decision Tracker** has an inline **Edit Outcome** drawer wired to `PATCH /api/decisions/{id}` which updates SQLite and re-retains in Hindsight.
28. **Is there live public deployment right now?** Deployment blueprints (`Dockerfile`, `render.yaml`, `vercel.json`) are ready, while all verified end-to-end runs so far were local (`127.0.0.1`).
29. **What is currently NOT implemented?** Multi-tenant user auth/login, real-time external webhook integrations (Zendesk/Slack), and public Render/Vercel hosting verification.
30. **What would you build next?** Background job workers for huge CSVs, live Zendesk/GitHub/AppStore webhook sync, and role-based authentication.

---

## 4. 30 Technical Interview Questions & Answers

1. **Explain FastAPI's `lifespan` vs deprecated `on_event`:** `lifespan` is an `@asynccontextmanager` in `main.py` ensuring `init_db()` completes cleanly before serving requests and handles teardown cleanly.
2. **Why `check_same_thread=False` and WAL in SQLite?** FastAPI runs sync DB helpers inside threadpool workers or async routes; WAL lets concurrent readers read snapshots while writes commit without locking.
3. **Why did `ensure_bank` need module-level caching?** Stateless DI instantiates `HindsightService` per request; an instance flag `self._bank_initialized` reset on every API call, causing repeated `acreate_bank` calls. `_INITIALIZED_BANKS` caches per `(base_url, bank_id)`.
4. **Why avoid retrying `TimeoutError` inside `_run_with_rate_limit_retry`?** A `300s` HTTP timeout indicates resource exhaustion/hang; retrying 4x multiplies a single failure into a 20-minute UI freeze. Only `429` rate limits should backoff-retry.
5. **Difference between RAG and Hindsight AI Memory?** Standard RAG embeds static chunks for stateless similarity lookup; Hindsight extracts atomic facts, maintains entity graphs + temporal indexes, consolidates observations, and runs multi-turn agentic `Reflect`.
6. **How does `asyncio.Semaphore(3)` protect CSV ingestion?** `asyncio.gather` over 25 rows simultaneously would spike Groq `8,000 TPM` immediately; `Semaphore(3)` bounds active concurrent LLM classification coroutines to 3.
7. **Why separate `recommendations` and `decisions` tables?** Enforces workflow governance—AI-generated hypotheses (`recommendations`) cannot masquerade as company-approved engineering commitments (`decisions`) until explicitly promoted (`linked_decision_id`).
8. **How does `compute_content_hash` prevent near-duplicate CSV imports?** Normalizes whitespace, casing, date prefix (`[:10]`), channel, customer, and product before SHA-256 hashing so re-uploading the same file with extra spaces still hits `UNIQUE(content_hash)`.
9. **Why use `all_strict` tag matching in Hindsight?** `"any"` returns memories matching *either* company *or* product tag, risking cross-product leakage; `"all_strict"` requires every scoped tag (`company_*` AND `product_*`) to match.
10. **What is TEMPR retrieval in Hindsight?** Hindsight's hybrid retrieval pipeline combining **T**emporal, **E**ntity/graph, **M**BM25/full-text, **P**assage/semantic vector search, and cross-encoder **R**eranking.
11. **Why do reasoning models like `openai/gpt-oss-120b` fail with low `max_tokens` in JSON mode?** They emit hidden reasoning tokens before JSON output; capping at `600` truncates before `{` finishes, causing `Empty response from LLM` or invalid JSON. We raised `max_tokens` to `1600`.
12. **How do you ensure Pydantic catches invalid API inputs early?** `FeedbackCreate` and `DecisionCreate` use `Literal` enums, `ge`/`le` bounds (`rating: 1..5`), and `min_length`/`max_length` constraints before any service method runs.
13. **Why did Hindsight Reflect split synthesis happen, and how was it fixed?** When retrieved observations exceeded `context_budget` (`~9,079` tokens at `num_ctx=12288`), Hindsight split synthesis over chunks (+3 LLM calls). Raising `num_ctx=16384` + `MAX_CONTEXT_TOKENS=12000` + pre-recall kept Reflect in 1 pass.
14. **Explain CORS in `main.py` vs Vite dev proxy:** In dev, Vite proxies `/api` (`5173 -> 8000`) making frontend and API same-origin. In split production deployments, `CORSMiddleware` allows `CORS_ORIGINS`.
15. **How does Recharts respond cleanly to container sizes?** `<ResponsiveContainer width="100%" height="100%">` inside fixed-height Tailwind containers (`h-64`, `h-72`) dynamically measures SVG dimensions.
16. **How do you render LLM Markdown safely in React without XSS risks (`dangerouslySetInnerHTML`)?** `MarkdownProse.jsx` splits text with regexes and maps tokens strictly to native React elements (`<strong>`, `<code>`, `<table>`, `<button>`), avoiding raw HTML injection completely.
17. **What happens if Groq `openai/gpt-oss-120b` fails halfway through `ingest_csv_bytes`?** Each row catches `LLMServiceError` cleanly, marks `analysis_status='failed'` with `analysis_error` while preserving the raw row in SQLite, and still allows `sync_pending` later.
18. **Why pass `timestamp=created_at` to `aretain` instead of letting Hindsight default to `now`?** Otherwise 130 Q1 complaints loaded today would all share today's timestamp, breaking temporal Jan->Mar->Apr queries.
19. **How is SQL `AVG` / `%` safety handled when empty?** Every percentage division checks `if total else 0.0` (`analytics.py`, `impact_service.py`), avoiding `ZeroDivisionError` and returning `avg_rating=None` when no ratings exist.
20. **How do you handle Windows PowerShell quirks (`npm`, quotes, Docker)?** Invoke `npm.cmd` (bypassing `npm.ps1` policy), pass complex JSON env vars to Docker via `--env-file` (avoiding PowerShell inner-quote stripping), and use `host.docker.internal` with Ollama bound to `0.0.0.0:11434`.
21. **Why SQLite `PRAGMA foreign_keys=ON` inside `get_connection()`?** SQLite disables foreign-key enforcement per connection by default; setting it on every connection ensures `impact_reports` `ON DELETE CASCADE` works properly.
22. **Explain `list_companies_and_products` registration idempotency:** Uses deterministic MD5 IDs (`COMP-...`, `PROD-...`) with `INSERT OR IGNORE` so concurrent/repeated inserts never create duplicate product rows.
23. **How are `recommendations` updated without losing human workflow status?** `RecommendationService` looks up existing `(company_name, product_name, affected_feature, recommendation_kind)` and updates metrics/text in place while preserving `status` and `linked_decision_id`.
24. **How would you scale SQLite to multi-user production?** Swap `sqlite3` connection layer in `database.py` for PostgreSQL + connection pool (`asyncpg` / `psycopg`), add parameterized migrations (`Alembic`), and offload CSV AI jobs to a worker queue (`ARQ` / `Celery`).
25. **How do you defend against prompt injection inside customer feedback?** System prompts explicitly instruct the model to treat input strictly as customer data and return fixed JSON enums; `json_mode` + allowlist validation (`ALLOWED_SENTIMENTS`, `ALLOWED_SEVERITIES`, `ALLOWED_TYPES`) neutralize unexpected outputs.
26. **What is `embedding` vs `cross-encoder reranker` (observed in Hindsight logs)?** Bi-encoder embeddings retrieve top semantic candidates fast in vector space (`0.03s`); cross-encoder reranking scores `(query, fact)` pairs jointly for high precision (`~8.4s` for 102 candidates on CPU inside container).
27. **Why did `upload-csv` return `ai_processed_count` vs `retained_count`?** Users can configure `max_ai_rows=0..25` for fast heuristic ingestion while still retaining all inserted rows into Hindsight in chunks of 20.
28. **How do you test external AI/memory failures deterministically in CI?** Monkeypatching `_build_client` and setting unreachable `HINDSIGHT_BASE_URL=http://127.0.0.1:19999` inside `pytest` `tmp_path` fixtures guarantees deterministic tests for `503` behavior, batch fallback, and UUID resolution.
29. **What privacy risks exist with feedback intelligence systems?** Customer names/emails in tickets could be PII sent to external LLM APIs (`Groq`). Local-only mode (`LLM_PROVIDER=ollama`) keeps 100% of text on-premise; future PII scrubbing before cloud calls is straightforward to add in `groq_service.py`.
30. **Why store both `before_metrics_json` and `hindsight_reflection` inside `impact_reports`?** Freezing both exact SQL snapshots and the historical Reflect narrative lets users revisit historical evaluations instantly (`<100ms`) without re-running expensive LLM reflection every page load.
