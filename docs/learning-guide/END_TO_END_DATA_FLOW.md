# End-to-End Feature Workflows & Complete Record Trace

This guide traces **every implemented feature (A–N)** directly through the codebase, then walks **one real synthetic CloudDesk record (`CD-0120`)** end-to-end across all stages.

---

## Part 1: Every Implemented Feature Workflow (A–N)

### A. Manual Feedback Submission
1. **User action:** Fills Company, Product, Channel, Customer Name/Org, Rating, Date, Text, and `Classify with AI & Retain in Hindsight` checkbox, then clicks **Submit Feedback**.
2. **Frontend component:** `frontend/src/pages/FeedbackPage.jsx` (`handleManualSubmit`) -> `api.createFeedback(payload)` in `src/api/client.js`.
3. **API endpoint:** `POST /api/feedback` (`status_code=201`).
4. **Backend handler:** `create_feedback` in `backend/app/routers/feedback.py` -> `FeedbackService.insert_feedback_record` + `FeedbackService.process_feedback_item` in `backend/app/services/feedback_service.py`.
5. **Internal steps:**
   - Pydantic validates `FeedbackCreate` (`feedback_text` 5–5000 chars, valid `channel`, optional `rating` 1–5).
   - `insert_feedback_record` registers company/product, hashes `(channel, date[:10], customer_name, product_name, normalized_text)` via SHA-256 (`compute_content_hash`), returns `409 Conflict` on duplicate, else inserts into `feedback_records`.
   - If `run_ai=True`, `process_feedback_item` calls: (1) `HindsightService.recall_memories` (same product, max 5 prior memories), (2) `LLMService.analyze_feedback` (Groq -> Ollama fallback), updates SQLite, and (3) `HindsightService.retain_feedback` -> updates `memory_status='retained'`.
6. **Database tables:** `companies`, `products`, `feedback_records`, `memory_operations`.
7. **LLM involved:** Yes (when `run_ai=True`).
8. **Hindsight involved:** Yes (`Recall` before analysis + `Retain` after).
9. **Response:** Full enriched feedback JSON object (`201 Created` or `409` on duplicate).
10. **UI display:** Green/red banner with assigned ID (`FB-xxxx`) + refreshes table & sidebar counters.

### B. CSV Bulk Upload
1. **User action:** Picks Fallback Product, **AI Classification Budget** (`10`, `5`, `25`, or `0`), selects `.csv`, and clicks **Upload & Process CSV**.
2. **Frontend component:** `FeedbackPage.jsx` (`handleCsvUpload`) -> `api.uploadCsv(...)` (`FormData`).
3. **API endpoint:** `POST /api/feedback/upload-csv`.
4. **Backend handler:** `upload_csv` in `routers/feedback.py` -> `FeedbackService.ingest_csv_bytes`.
5. **Internal steps:**
   - Validates `.csv` extension, decodes `utf-8-sig`, parses via `pandas.read_csv`, checks required `feedback_text` column (`400 Bad Request` if missing/empty).
   - Inserts unique rows into SQLite (`duplicate_count` incremented via `content_hash`/ID checks).
   - Classifies first `max_ai_rows` (clamped `0..100`) concurrently via `asyncio.Semaphore(3)` (skips per-row Hindsight retain).
   - Batch-retains all inserted rows in chunks of `20` via `HindsightService.retain_feedback_batch` (`client.aretain_batch`).
6. **Database tables:** `companies`, `products`, `feedback_records`, `memory_operations`.
7. **LLM / Hindsight:** Both (`max_ai_rows > 0` calls LLM; `retain_memory=True` calls batch Hindsight Retain).
8. **Response:** `{inserted_count, duplicate_count, invalid_rows, ai_processed_count, retained_count, hindsight_error}`.
9. **UI display:** Animated `AIProgressPanel` while running, then summary banner + refreshed paginated table (`25` rows/page).

### C. AI Feedback Classification
- **Trigger:** Runs inside `FeedbackService.process_feedback_item` (manual create, CSV AI rows, **Re-Analyze** button in `FeedbackDetailModal`, or **Sync Pending Records to Hindsight** via `POST /api/feedback/sync-pending`).
- **Logic:** `LLMService.analyze_feedback` (`groq_service.py`) sends feedback + up to 6 recalled same-product memories in `json_mode=True` (`max_tokens=1600`), validates enums (`ALLOWED_SENTIMENTS`, `ALLOWED_SEVERITIES`, `ALLOWED_TYPES`), and saves 12 structured fields + `analysis_provider` into `feedback_records`. Also note: `Sync Pending` (`sync_pending` in `feedback_service.py`) includes a lightweight keyword heuristic fallback if an unanalyzed row needs quick classification when LLMs fail.

### D. Hindsight Retain
- **Where:** `HindsightService.retain_feedback` (single `client.aretain`), `retain_feedback_batch` (`client.aretain_batch`), and `retain_decision` (`client.aretain`).
- **Internal steps:** Calls `ensure_bank()` (cached in `_INITIALIZED_BANKS`), formats structured multi-line text (`_feedback_item_payload`) preserving `[FB_ID]`, `Quote`, `Classification`, `Main Point`, `Requested Improvement`, `Root Cause`, attaches `metadata` and `tags` (`company_*`, `product_*`, `channel_*`, `sentiment_*`, `type_*`), and logs latency/status to SQLite `memory_operations`.

### E. Historical Feedback Recall
- **Where:** Manual console in `MemoryExplorerPage.jsx` -> `POST /api/memory/recall`; also called internally by `process_feedback_item`, `RecommendationService`, `ImpactService`, `chat.py`, and `reflect_memories`.
- **Backend:** `trigger_recall` (`routers/memory.py`) -> `HindsightService.recall_memories` -> `client.arecall(..., tags=scoped_tags, tags_match='all_strict')` -> `_matches_product_scope` defense filter -> `_extract_feedback_id` -> logs to `memory_operations`.
- **Failure rule:** If Hindsight is down/unreachable, raises `HindsightUnavailableError` -> HTTP `503` (never fakes SQLite results as memory).

### F. Hindsight Reflect
- **Where:** Triggered from **Product Dashboards** (`Run Hindsight Product Reflect`), **Issue Explorer** (`Hindsight Reflect`), **Impact Analysis**, **Ask Insightrix AI**, and **Memory Explorer** (`POST /api/memory/reflect`).
- **Backend:** `HindsightService.reflect_memories`:
  1. Pre-recalls `8` (`low`) or `12` (`mid`/`high`) tight product-scoped memories via `client.arecall` and injects them as focused `context`.
  2. Calls `client.areflect` (`max_tokens=1300/1800`, `tags_match='all_strict'`, `exclude_mental_models=True`).
  3. Maps any internal Hindsight Postgres UUIDs in `based_on` / `text` back to real feedback IDs (`CD-*`, `FB-*`, `DEC-*`).
  4. If a token-limit error occurs (`OutputTooLong`), automatically runs **hierarchical batch Reflect fallback**: summarizes 4-memory subsets via `areflect`, then combines them in a final `areflect` call.

### G. Root Cause & Cross-Time Issue Explorer
1. **User:** Opens **Issue Explorer** (`IssueExplorerPage.jsx`), optionally filters by product, views complaint clusters (`2026-01 – 2026-03`), expands chronological evidence (`Show all N`), or clicks **Hindsight Reflect**.
2. **Endpoints:** `GET /api/analytics/issues` and `POST /api/analytics/issues/reflect`.
3. **Backend:** `issue_clusters` & `reflect_recurring_issues` in `backend/app/routers/analytics.py`.
4. **Logic:** Groups `sentiment='negative'` rows in SQLite by `(product_name, product_area, category)` counting distinct months & customers + root causes. Clicking **Hindsight Reflect** triggers product-scoped `reflect_memories` for that `product_area` and displays formatted Markdown + clickable feedback ID pills.

### H. AI Product Improvement Recommendations (AI Roadmap)
1. **User:** Opens **AI Roadmap** (`RecommendationsPage.jsx`), clicks **Generate AI Roadmap**, updates status dropdown (`Suggested by AI` -> `Approved` / `In Development` / `Completed` / `Rejected`), or clicks **Approve as Decision**.
2. **Endpoints:** `GET /api/recommendations`, `POST /api/recommendations/generate`, `PATCH /api/recommendations/{id}/status`, `POST /api/recommendations/{id}/promote`.
3. **Backend:** `RecommendationService` (`recommendation_service.py`).
4. **Logic:**
   - Groups actionable SQLite records into `(product_name, product_area, kind)` where `kind` splits `new_feature_proposal` vs `existing_feature_improvement`.
   - Runs **parallel `asyncio.gather` product-scoped `recall_memories`** (`use_hindsight=True`) extracting clean word-boundary `Quote:` excerpts.
   - Scores priority/severity deterministically via `_score_priority` from SQL counts.
   - Makes **one batched LLM JSON refinement call** (`drafts` up to 12 clusters) to sharpen titles & descriptions, upserts into `recommendations`, and computes `cross_product_themes` across 2+ products.
   - `promote_to_decision` creates a linked row in `decisions` (`DEC-*`), retains it in Hindsight, and saves `linked_decision_id`.

### I. Company-Wide Dashboard
- **Component & Endpoint:** `DashboardPage.jsx` -> `GET /api/analytics/overview` (`analytics.py`).
- **Logic:** `_query_filtered_records` applies optional `product_name`, `sentiment`, `category`, `channel`, `date_from`, `date_to` filters on `feedback_records`; aggregates KPIs, monthly trends (stacked bar chart), sentiment share (donut), per-product breakdown (horizontal bar), latest-month emerging themes, cross-product issues (shared `product_area` OR shared negative/request `category` across >= 2 products), severe negative problems, and top recommendation previews. **No LLM or Hindsight calls**—pure SQL truth (`<100ms`).

### J. Individual Product Dashboard
- **Component & Endpoint:** `ProductDashboardPage.jsx` -> `GET /api/analytics/product/{product_name}`.
- **Logic:** Strictly filters SQLite to a single `product_name`, computing KPIs, monthly stacked bars, donut, **Product Strengths**, **Product Weaknesses**, **Areas & Source Channels**, unresolved problems (negative items not resolved by a prior `Completed` decision), feature requests, customer requirements, product recommendations, and tracked decisions. Has an optional **Run Hindsight Product Reflect** button (`POST /api/memory/reflect`) that synthesizes historical needs strictly within that product's tag scope.

### K. Ask Insightrix AI
1. **User:** Selects Company-Wide or specific Product + Reflect Depth (`low`/`mid`/`high`), clicks a suggested prompt or types a question.
2. **Component & Endpoint:** `AskEchoMindPage.jsx` -> `POST /api/chat/ask` (`backend/app/routers/chat.py`).
3. **Internal flow:**
   - Calls `hindsight.recall_memories(..., max_tokens=1600)` (fails with `503` if Hindsight is unreachable).
   - Calls `hindsight.reflect_memories(...)` (if `Reflect` times out after `Recall` succeeded, gracefully degrades to summarizing from `Recall` + `SQLite`!).
   - Queries SQLite for exact `total`, `positive`, `negative`, `feature_requests_and_requirements`, `by_product`, `tracked_decisions`, `recommendations`, and cited `feedback_records`.
   - Calls `LLMService.synthesize_chat_answer` separating **Factual Findings** (with tables & clickable `[ID]` citations) from **AI Recommendations**.
   - Persists user + assistant turns into SQLite `chat_messages` (`GET /api/chat/history`, `DELETE /api/chat/history`).

### L. Product Decision Tracking
- **Component & Endpoints:** `DecisionsPage.jsx` -> `GET /api/decisions`, `POST /api/decisions`, `PATCH /api/decisions/{id}` (`routers/decisions.py` -> `ImpactService`).
- **Internal flow:** Creates or updates decision rows (`DEC-001`, `DEC-002`, ...) with `status`, `actual_outcome` (editable inline via **Edit Outcome** drawer), `implementation_notes`, and `related_feedback_ids`, and retains/updates the decision document into Hindsight (`retain_decision`).

### M. Before-and-After Impact Analysis
1. **Component & Endpoints:** `ImpactAnalysisPage.jsx` -> `GET /api/decisions/impact-reports`, `POST /api/decisions/{id}/impact` (`ImpactService.analyze_decision_impact`).
2. **Internal flow:**
   - Fetches SQLite `feedback_records` scoped strictly to `(decision.company_name, decision.product_name)` and splits by `created_at[:10] < decision_date` (`before`) vs `>= decision_date` (`after`).
   - Computes SQLite counts, negative/positive %, average ratings, and top themes for `overall` and `target_area` (`_compute_period_metrics`).
   - Runs product-scoped `hindsight.recall_memories` + `hindsight.reflect_memories` (if `after_count == 0`, e.g. `DEC-002` dated `2026-12-18`, summarizes pre-decision baseline and returns `verdict="insufficient_data"`).
   - Evaluates quantitative `verdict` (`improved` if `neg_delta <= -20` & `pos_delta >= 15`, `mixed`, `worsened`, `no_change`, or `insufficient_data` when either period `< 3` records), writes correlation-vs-causation disclaimer, saves snapshot to `impact_reports`, and renders Markdown + clickable citations + bar chart.

### N. Settings, System Health & Memory Explorer
- **Settings (`SettingsPage.jsx` -> `GET /api/status`):** Probes live Hindsight (`aget_version`), Groq (`client.models.list`) + Ollama (`/api/tags`), and SQLite record/sync counts; renders capability chips, sync progress bar, architecture cards, and interactive local Docker vs Hindsight Cloud tabs.
- **Memory Explorer (`MemoryExplorerPage.jsx` -> `/api/memory/operations`, `/api/memory/bank`):** Displays `Retain`/`Recall`/`Reflect`/reliability KPIs, live Recall/Reflect test console, paginated bank memories parsed into structured cards (with `in_sqlite` tagging & `Archive` badge), and full operation audit log.

---

## Part 2: Complete Trace of One Synthetic CloudDesk Record (`CD-0120`)

Let's trace **`CD-0120`** (real synthetic record from `data/clouddesk_feedback_pre_update.csv` line 2) from ingestion to post-fix verification:

```mermaid
flowchart TD
    S1["1. Ingestion (CD-0120, 2026-01-06)<br/>CloudDesk Analytics • Apex Freight<br/>'overview dashboard takes nearly 18 seconds...'"] --> S2["2. Demo/CSV Service -> SQLite<br/>compute_content_hash() prevents dupes<br/>INSERT INTO feedback_records"]
    S2 --> S3["3. Hindsight Retain<br/>HindsightService.retain_feedback_batch()<br/>tags=['product_clouddesk_analytics', 'sentiment_negative', ...]"]
    S3 --> S4["4. Historical Recall & Reflect<br/>February timeouts + March freezes recalled together<br/>Reflect connects Dashboard & Analytics degradation"]
    S4 --> S5["5. Issue Explorer & AI Roadmap<br/>Clustered under Dashboard & Analytics (32 neg records)<br/>AI Roadmap proposes critical fix citing CD-0120"]
    S5 --> S6["6. Decision Tracking (DEC-001)<br/>Shipped 2026-04-01: Query Engine & Virtualized Charts<br/>Linked to CD-0120.. + retained to Hindsight"]
    S6 --> S7["7. Phase 2 April Feedback + Impact Analysis<br/>Before: 100% neg (n=32) -> After: 0% neg (n=10)<br/>Verdict: Improved + Correlation != Causation note"]
```

| Stage | What Happens to `CD-0120` | Exact File & Function |
|---|---|---|
| **1. Record Source** | Synthetic record: `id=CD-0120`, `product_name="CloudDesk Analytics"`, `customer_name="Aisha Foster"`, `company="Apex Freight"`, `channel="support_ticket"`, `rating=2`, `created_at="2026-01-06T08:37:00Z"`, text: *"The main CloudDesk Analytics overview dashboard takes nearly 18 seconds to load every morning when our team logs in."* | `data/clouddesk_feedback_pre_update.csv` (line 2) |
| **2. Ingestion & SQLite** | Demo Phase 1 (`POST /api/demo/phase1`) calls `load_phase1_pre_update` -> `ingest_csv_bytes` -> `insert_feedback_record`. Registers `CloudDesk Corp` & `CloudDesk Analytics`, computes SHA-256 `content_hash`, stores row in `feedback_records` (or manual upload runs `analyze_feedback` via Groq/Ollama). | `backend/app/services/demo_service.py`, `feedback_service.py`, `database.py` |
| **3. Hindsight Retain** | `_retain_records_in_batches` -> `HindsightService.retain_feedback_batch` builds `_feedback_item_payload(CD-0120)` with `document_id="CD-0120"` and tags `['feedback', 'company_clouddesk_corp', 'product_clouddesk_analytics', 'channel_support_ticket', 'sentiment_negative', 'type_complaint']` -> `client.aretain_batch(...)` -> sets `memory_status='retained'`. | `backend/app/services/hindsight_service.py` (`_feedback_item_payload`, `retain_feedback_batch`) |
| **4. Future Recall** | When later Analytics complaints arrive in Feb/Mar (e.g. timeouts & tab freezes) or when `ImpactService` runs, `recall_memories(..., product_name='CloudDesk Analytics')` sends `tags=['company_clouddesk_corp', 'product_clouddesk_analytics']`, `tags_match='all_strict'` -> returns `CD-0120` + related facts. | `backend/app/services/hindsight_service.py` (`recall_memories`, `_scope_tags`) |
| **5. Reflect & Issue Explorer** | On **Issue Explorer** (`POST /api/analytics/issues/reflect?product_area=Dashboard%20%26%20Analytics&product_name=CloudDesk%20Analytics`), `reflect_memories` pre-recalls top Analytics memories including `CD-0120`, synthesizes recurring latency patterns across Jan–Mar, resolves IDs, and renders clickable `CD-0120` pill via `<MarkdownProse />`. | `backend/app/routers/analytics.py`, `IssueExplorerPage.jsx`, `MarkdownProse.jsx` |
| **6. AI Roadmap & Dashboard** | `analytics_overview` & `product_dashboard` include `CD-0120` in KPI totals, `2026-01` negative bars, and `Most Severe Customer Problems` table. `RecommendationService.generate_recommendations` clusters `CD-0120` with 31 other `Dashboard & Analytics` complaints and cites `CD-0120` in `supporting_feedback_ids`. | `backend/app/routers/analytics.py`, `recommendation_service.py`, `DashboardPage.jsx`, `RecommendationsPage.jsx` |
| **7. Decision Tracking** | Phase 2 (`POST /api/demo/phase2`) queries Q1 negative CloudDesk Analytics IDs (`LIMIT 15`, sorted `created_at ASC`)—so `CD-0120` (dated `2026-01-06`, the earliest!) is linked in `DEC-001.related_feedback_ids`, and `DEC-001` is retained into Hindsight via `retain_decision`. | `backend/app/services/demo_service.py` (`load_phase2_decision_and_post_update`), `impact_service.py` (`create_decision`) |
| **8. Before/After Impact Analysis** | `POST /api/decisions/DEC-001/impact` splits `CloudDesk Analytics` records at `2026-04-01`. `CD-0120` contributes to `before_metrics.target_area` (`100% neg, n=32`), is recalled & reflected against April post-update feedback (`0% neg, n=10` in target area), and shows `verdict="improved"` with `CD-0120` clickable in `cited_feedback_ids`. | `backend/app/services/impact_service.py` (`analyze_decision_impact`), `ImpactAnalysisPage.jsx` |
