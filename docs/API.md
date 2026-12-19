# Insightrix AI — REST API Reference

Interactive Swagger UI is available at `/docs` and OpenAPI JSON at `/openapi.json`.

## Health & System Status
- `GET /api/health` — Liveness probe (`{"status": "ok"}`).
- `GET /api/status` — Live status of Hindsight (`aget_version`), Groq + Ollama fallback, and SQLite record counts.

## Companies, Products & Feedback
- `GET /api/feedback/products` — List companies and products with exact feedback/positive/negative counts.
- `GET /api/feedback` — Paginated feedback list with filters (`company_name`, `product_name`, `sentiment`, `feedback_type`, `category`, `product_area`, `channel`, `priority`, `memory_status`, `date_from`, `date_to`, `search`, `limit`, `offset`).
- `POST /api/feedback` — Submit feedback (`201 Created`, `409 Conflict` on SHA-256 duplicate). Runs product-scoped Hindsight Recall → Groq/Ollama Classification → Hindsight Retain.
- `POST /api/feedback/upload-csv` — Multipart CSV upload (`file`, `company_name`, `product_name`, `run_ai`, `retain_memory`, `max_ai_rows`).
- `POST /api/feedback/{feedback_id}/analyze` — Re-run Recall → LLM Classification → Retain.
- `POST /api/feedback/sync-pending` — Process pending records into LLM/Hindsight.
- `GET /api/feedback/{feedback_id}` / `DELETE /api/feedback/{feedback_id}`

## Company-Wide & Individual Product Dashboards
- `GET /api/analytics/overview` — Company-wide dashboard metrics with filters (`company_name`, `product_name`, `sentiment`, `category`, `channel`, `date_from`, `date_to`).
- `GET /api/analytics/product/{product_name}` — Strictly isolated dashboard for a single product (KPIs, sentiment trends, strengths, weaknesses, recurring complaints, feature requests, requirements, unresolved issues, decisions, recommendations).
- `GET /api/analytics/issues` — Cross-customer, cross-month negative issue clusters (filterable by `product_name`).
- `POST /api/analytics/issues/reflect` — Live Hindsight `Reflect` synthesis (`product_area`, optional `product_name`).

## AI Product Improvement Intelligence & Roadmap
- `GET /api/recommendations` — Filterable by `company_name`, `product_name`, `kind`, `status`.
- `POST /api/recommendations/generate` — Generates prioritized existing-feature improvements and new-feature proposals from SQLite counts + product-isolated Hindsight `Reflect`.
- `PATCH /api/recommendations/{rec_id}/status` — Update roadmap status (`Suggested by AI`, `Under Review`, `Approved`, `In Development`, `Completed`, `Rejected`).
- `POST /api/recommendations/{rec_id}/promote` — Convert a recommendation into a tracked Product Decision (`201 Created`).

## Decisions & Before-and-After Impact Analysis
- `GET /api/decisions` — List decisions (filterable by `company_name`, `product_name`).
- `POST /api/decisions` — Create decision (`Proposed`, `Approved`, `In Progress`, `Completed`, `Rejected`) and retain in Hindsight.
- `PATCH /api/decisions/{decision_id}` — Update decision and re-retain in Hindsight.
- `GET /api/decisions/impact-reports` — Saved before-and-after impact reports.
- `POST /api/decisions/{decision_id}/impact` — Product-isolated before/after SQL comparison + Hindsight Recall & Reflect + correlation-vs-causation assessment.

## Ask Insightrix AI
- `POST /api/chat/ask` — Company-wide (`product_name=null`) or product-scoped (`product_name="..."`) Q&A backed by SQLite metrics + Hindsight Recall & Reflect + Groq/Ollama synthesis.
- `GET /api/chat/history` / `DELETE /api/chat/history`

## Hindsight Memory Explorer
- `GET /api/memory/operations` — Audit trail of Retain, Recall, Reflect, Bank Init (filterable by `operation_type`, `product_scope`).
- `GET /api/memory/bank` — Live `alist_memories` inspection (filterable by `product_name`, `search_query`).
- `POST /api/memory/recall` — Interactive Recall query (supports `product_name` isolation).
- `POST /api/memory/reflect` — Interactive Reflect query (supports `product_name` isolation).

## Multi-Product CloudDesk Demo
- `GET /api/demo/status`
- `POST /api/demo/phase1` — Loads 130 synthetic multi-product Q1 records (`DEMO DATA`).
- `POST /api/demo/phase2` — Creates `DEC-001` (`CloudDesk Analytics`) and loads 45 synthetic April records.
- `POST /api/demo/reset` — Resets local SQLite demo tables.
