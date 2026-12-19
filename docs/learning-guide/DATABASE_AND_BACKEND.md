# Database & Backend Architecture Deep Dive

---

## 1. SQLite Relational Schema (`backend/app/database.py`)

Insightrix AI stores structured operational records in SQLite (`backend/echomind.db`) using **WAL journal mode** (`PRAGMA journal_mode=WAL;`) for concurrent reads/writes and enforced foreign keys (`PRAGMA foreign_keys=ON;`).

### Entity Relationship Overview

```mermaid
erDiagram
    companies ||--o{ products : owns
    companies ||--o{ feedback_records : receives
    decisions ||--o{ impact_reports : generates
    recommendations }o--o| decisions : "promoted_to (linked_decision_id)"
```

### All 8 Tables Implemented in `init_db()`

1. **`companies`** (`id TEXT PK`, `name TEXT UNIQUE`, `description`, `is_synthetic`, `created_at`) — Tracks organizations (e.g. `CloudDesk Corp`).
2. **`products`** (`id TEXT PK`, `company_name`, `name`, `description`, `is_synthetic`, `created_at`, `UNIQUE(company_name, name)`) — Automatically registered via `register_company_and_product()` on every feedback insert (`PROD-<MD5>`).
3. **`feedback_records`** (`id TEXT PK`, `company_name`, `product_name`, `customer_name`, `customer_email`, `company`, `channel`, `rating`, `feedback_text`, `created_at`, **`content_hash TEXT UNIQUE`**, `is_synthetic`, 12 AI classification columns, `analysis_status`, `analysis_provider`, `analysis_error`, `recalled_context_json`, `memory_status`, `hindsight_document_id`, `hindsight_error`, `analyzed_at`, `ingested_at`).
4. **`recommendations`** (`id TEXT PK` e.g. `REC-001`, `company_name`, `product_name`, `affected_feature`, `recommendation_kind`, `title`, `problem_description`, `what_to_improve`, `implementation_direction`, `why_necessary`, `priority`, `severity`, `customer_impact`, `supporting_count`, `supporting_feedback_ids_json`, `supporting_quotes_json`, `historical_context`, `expected_benefit`, `confidence_level`, `evidence_limitations`, `source_origin`, `status`, `linked_decision_id`, `created_at`, `updated_at`).
5. **`decisions`** (`id TEXT PK` e.g. `DEC-001`, `company_name`, `product_name`, `recommendation_id`, `title`, `decision_date`, `related_feedback_ids_json`, `problem_addressed`, `product_area`, `action_taken`, `expected_outcome`, `actual_outcome`, `implementation_notes`, `unresolved_requirements_json`, `status`, `memory_status`, `hindsight_document_id`, `hindsight_error`, `created_at`, `updated_at`).
6. **`impact_reports`** (`id INTEGER PK AUTOINCREMENT`, `decision_id FK -> decisions(id) ON DELETE CASCADE`, `before_metrics_json`, `after_metrics_json`, `recalled_memories_json`, `hindsight_reflection`, `verdict`, `confidence`, `correlation_vs_causation_note`, `cited_feedback_ids_json`, `created_at`).
7. **`memory_operations`** (`id INTEGER PK AUTOINCREMENT`, `operation_type`, `bank_id`, `product_scope`, `query_or_summary`, `related_feedback_ids_json`, `request_payload_json`, `response_summary_json`, `success`, `latency_ms`, `error_message`, `created_at`) — Audit trail powering **Memory Explorer**.
8. **`chat_messages`** (`id INTEGER PK AUTOINCREMENT`, `session_id`, `product_scope`, `role`, `content`, `cited_feedback_ids_json`, `recalled_memories_json`, `reflection_text`, `created_at`) — Persists **Ask Insightrix AI** conversation history per product scope.

### Indexes Created (`database.py:255-263`)
- `idx_feedback_created_at`, `idx_feedback_sentiment`, `idx_feedback_product`, `idx_feedback_company`, `idx_feedback_type`, `idx_feedback_memory_status`, `idx_rec_product`, `idx_mem_ops_type`.

---

## 2. Duplicate Detection & Exact SQL Calculations

### SHA-256 Deduplication (`compute_content_hash`)
```python
normalized = "|".join([
    (channel or "").strip().lower(),
    (created_at or "").strip()[:10],
    (customer_name or "").strip().lower(),
    (product_name or "Unassigned").strip().lower(),
    " ".join((feedback_text or "").strip().lower().split()),
])
return hashlib.sha256(normalized.encode("utf-8")).hexdigest()
```
Both `insert_feedback_record` (`POST /api/feedback` returning `409 Conflict`) and `ingest_csv_bytes` (incrementing `duplicate_count`) check `content_hash` AND `id` uniqueness before inserting.

### SQLite vs Hindsight Responsibilities

| Concern | SQLite (`echomind.db`) | Hindsight (`hindsight_pg0`) |
|---|---|---|
| **Total feedback / sentiment % / avg rating** | Exact SQL queries & Python counters (`analytics.py`) | Never used for aggregate counting |
| **Product isolation** | `WHERE product_name = ?` | Strict `product_<slug>` tag matching (`all_strict`) + metadata checks |
| **Before/after date split** | `created_at[:10] < cutoff` vs `>= cutoff` | Temporal `timestamp` retrieval & longitudinal `Reflect` |
| **Cross-month symptom linking** | Groups `(product_name, product_area, category)` | Discovers semantic & entity links across months/customers |

---

## 3. Backend Module Walkthrough

- **`backend/app/config.py`:** `Settings(BaseSettings)` loads `.env` from `PROJECT_ROOT` or `BACKEND_DIR` cleanly with `@lru_cache`.
- **`backend/app/main.py`:** Initializes SQLite schema in `lifespan`, registers `CORSMiddleware`, mounts 8 modular `APIRouter`s (`health`, `feedback`, `analytics`, `recommendations`, `chat`, `decisions`, `memory`, `demo`).
- **`backend/app/schemas.py`:** Strict Pydantic v2 validation schemas (`FeedbackCreate`, `DecisionCreate`, `DecisionUpdate`, `RecommendationGenerateRequest`, `PromoteRecommendationRequest`, `ChatAskRequest`, `ReflectRequest`, `RecallRequest`).
- **Routers (`backend/app/routers/`):**
  - `feedback.py` -> CRUD + CSV upload + `/sync-pending` + `/products`.
  - `analytics.py` -> `/overview`, `/product/{product_name}`, `/issues`, `/issues/reflect`.
  - `recommendations.py` -> `/api/recommendations`, `/generate`, `/{id}/status`, `/{id}/promote`.
  - `decisions.py` -> `/api/decisions`, `/{id}` PATCH, `/{id}/impact` POST, `/impact-reports` GET.
  - `chat.py` -> `/api/chat/ask`, `/history`.
  - `memory.py` -> `/api/memory/operations`, `/bank` (with SQLite `in_sqlite` enrichment), `/recall`, `/reflect`.
  - `demo.py` -> `/api/demo/status`, `/phase1`, `/phase2`, `/reset`.
  - `health.py` -> `/api/health`, `/api/status` (masks secrets via `_mask_secret`).
- **Concurrency & Async Patterns:**
  - `ingest_csv_bytes` bounds concurrent LLM calls with `asyncio.Semaphore(3)` + `asyncio.gather(...)` while batching Hindsight Retain in chunks of `20`.
  - `RecommendationService.generate_recommendations` runs product-scoped Hindsight `Recall` calls in parallel using `asyncio.gather(*(_fetch_recall(p) for p in unique_products))`.
  - SQLite calls use short-lived context-managed connections (`with get_connection() as conn:`) with automatic commit/rollback and `check_same_thread=False`.
