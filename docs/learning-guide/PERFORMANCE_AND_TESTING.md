# Performance, Optimization, and Testing

Every latency figure and test result below was **actually measured** during live runs on this workspace (`echomind-hindsight` v1.3.2 Docker container + Windows Ollama CUDA0 RTX 3050 + Groq free tier + FastAPI + SQLite).

---

## 1. Performance Bottlenecks Diagnosed & Fixed

### Why `Reflect` Previously Took 30–60+ Seconds (or 300s Timeout on CPU)
1. **Multi-step agentic tool loop inside Hindsight:** By default, Hindsight's `Reflect` agent ran `agent_1` (`search_observations(max_tokens=5000)` -> ~20,200 chars), `agent_2` (`recall(max_tokens=1000)` -> ~15,229 chars), hit `Context budget exceeded` (`~11,886 >= 9,079`), and triggered **3 extra split-synthesis LLM calls** (`final_map_1`, `final_map_2`, `final`) = **5 sequential local LLM passes**!
2. **CPU vs CUDA GPU fallback:** When Windows free RAM dropped to ~`1.9 GiB`, Ollama `0.40.24` briefly loaded in CPU mode (`179s` per single pass -> `300s` wall-clock timeout!). Once Ollama reloaded `CUDA0` on **RTX 3050 6GB** and we switched Hindsight to **`qwen2.5:1.5b`**, single passes dropped dramatically.
3. **Timeout Retry Storm Bug (Fixed):** `_run_with_rate_limit_retry` originally treated `"timed out"` as a transient error and retried `300s` timeouts 4 more times (`~20+ minutes`). We removed timeouts from retry logic and capped client HTTP timeout at `120s`.

### Why AI Roadmap (`POST /api/recommendations/generate`) Took 62.23s -> 12.55s
- Previously ran 5 sequential `reflect_memories` calls + 12 sequential LLM calls.
- Optimized to **parallel `asyncio.gather` product-scoped `Recall` calls + 1 single batched JSON LLM refinement call** (no slow `Reflect` pass inside roadmap synthesis).

### Why CSV Ingestion (`POST /api/feedback/upload-csv`) Takes ~33s for 10 Rows
- Even with concurrent LLM classification (`asyncio.Semaphore(3)`) and chunked `aretain_batch` (`chunk_size=20`), Hindsight `Retain` runs local fact extraction, entity resolution, and embedding per item via Ollama, plus Groq hits its `8,000 TPM` ceiling and falls over to local Ollama. Default `max_ai_rows` was tuned from `25` to `10` (configurable `10 / 5 / 25 / 0` in UI).

---

## 2. Measured Live Benchmarks (Verified HTTP 200)

| Operation | Before Optimization (`qwen2.5:3b` + multi-pass Reflect) | After Optimization (`qwen2.5:1.5b` + `NUM_CTX=16384`, `MAX_ITER=2`, parallel Recall) |
|---|---|---|
| **AI Roadmap (`POST /api/recommendations/generate`)** | `62.23s` | **`12.55s`** (~5.0x faster) |
| **Issue Explorer Reflect (`CloudDesk Analytics`)** | `57.50s` | **`14.99s`** (~3.8x faster) |
| **Before/After Impact (`DEC-001`)** | `65.18s` | **`18.83s`** (~3.5x faster) |
| **Ask Insightrix AI (`low` budget)** | `99.95s` | **`21.05s`** (~4.7x faster) |
| **CSV Upload & Batch Retain (10 rows, `qwen2.5:3b` run)** | Sequential per-row | **`33.17s`** (10 inserted, 10 retained) |
| **Memory Bank Listing (`GET /api/memory/bank?limit=5`)** | — | **`0.10s`** |

---

## 3. Rate Limits & Remaining Future Optimizations

- **Groq `HTTP 429` Handling:** Verified via live header checks (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b` all enforce `x-ratelimit-limit-tokens: 8000`, `rpm: 100` on free tier). When Groq returns `429`, `LLMService._chat_completion` tries `groq_fallback_model`, then automatically fails over to local Ollama (`127.0.0.1:11434/v1`).
- **Token-Limit Fallback:** `reflect_memories` includes a 3-stage protection against `LLM output exceeded token limits`: container `NUM_CTX=16384` + `MAX_CONTEXT_TOKENS=12000`, pre-recall `context` injection, and 4-item chunked batch Reflect fallback.
- **Possible Future Optimizations (Not Yet Implemented):**
  1. Async background job queue (`Celery` / `FastAPI BackgroundTasks` + WebSockets/polling) for large 500+ row CSV AI processing.
  2. Server-side SQLite cache/TTLs on `/api/status` connection probes.
  3. Code-splitting Recharts bundles in Vite to eliminate the >500 kB chunk rollup warning.

---

## 4. Automated Test Suite (`pytest`) & Build Verification

### Backend Tests (`10 passed` in `26.29s`)

**`backend/tests/test_api.py` (7 integration tests using isolated `tmp_path` SQLite DB):**
1. `test_health_and_status`: Checks `/api/health` (`200`) and `/api/status` SQLite engine & disconnected Hindsight reporting.
2. `test_manual_feedback_and_duplicate_prevention`: Tests `POST /api/feedback` (`201`, `FB-*` ID) and `409 Conflict` duplicate blocking via SHA-256 `content_hash`.
3. `test_csv_validation_and_ingestion`: Confirms invalid CSV returns `400` and valid CSV deduplicates duplicate rows.
4. `test_multi_product_clouddesk_demo_and_product_dashboards`: Loads Phase 1 (`130`) + Phase 2 (`45` + `DEC-001`), checks `175` total overview count and strict `CloudDesk Billing` product dashboard isolation.
5. `test_recommendations_generate_status_and_promote`: Verifies `POST /api/recommendations/generate` (>=3 items, >=2 supporting IDs each), `PATCH /status` -> `Approved`, and `POST /promote` -> linked `DEC-*`.
6. `test_hindsight_unavailable_never_fakes_memory`: Verifies `/api/memory/recall` and `/api/chat/ask` return `HTTP 503` (never faked via SQLite) and log `success=False` in `memory_operations`.
7. `test_sqlite_persistence_and_decision_lifecycle`: Creates feedback + decision, updates decision (`Completed`), resets app settings cache, creates a new `TestClient`, and verifies data + `/docs` persistence.

**`backend/tests/test_hindsight_reflect.py` (3 unit tests with mocked Hindsight SDK):**
8. `test_reflect_hierarchical_batch_fallback`: Simulates `LLM output exceeded token limits` on first `areflect` call and verifies product-scoped `arecall` -> 2 chunk `areflect` calls -> 1 final combine `areflect` call (`CD-010` included, unrelated Billing `CD-099` excluded).
9. `test_reflect_token_limit_graceful_error_when_empty_recall`: Verifies clear user-friendly `HindsightUnavailableError` when fallback finds no memories.
10. `test_reflect_resolves_hindsight_uuids_and_caches_bank_init`: Verifies Postgres UUID (`e94223cb-...`) gets replaced with `CD-0042` and `_INITIALIZED_BANKS` caches `ensure_bank` (`acreate_bank` called once across 2 instances).

### Frontend Production Build & Browser Checks
- `npm.cmd run build` (Vite v7.3.8): Compiled **2,011 modules** cleanly in **`5.02s`** (`0` errors) after the final `SettingsPage.jsx` edit.
- Headless browser audit verified all 10 tabs render cleanly with `0` JS console errors, 25-row Feedback pagination, formatted Markdown tables & clickable IDs, and `Re-Check Connections` updating live telemetry (`GET /api/status` `200`).

### Honest Scope Disclaimer (What Tests Do & Do Not Prove)
- **What they prove:** SQLite persistence, schema integrity, strict product filtering, SHA-256 deduplication, 503 non-faking behavior, UUID resolution, frontend compilation, and live Hindsight Retain/Recall/Reflect working against Docker + Ollama GPU + Groq.
- **What they do NOT prove:** Automated `pytest` uses mocked/offline Hindsight endpoints (`127.0.0.1:19999` or monkeypatched `fake_client`) for fast deterministic CI; no automated load testing at 10,000+ concurrent users or multi-tenant authentication tests exist; live public cloud deployment on Render/Vercel has not been verified yet.
