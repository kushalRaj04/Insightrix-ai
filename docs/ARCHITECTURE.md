# Insightrix AI — System Architecture

> **Turn Customer Voices Into Product Intelligence.**

## 1. Product Vision & Separation of Concerns

Insightrix AI transforms multi-channel customer feedback across **multiple companies and products** into evidence-backed business and product intelligence.

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Application & Exact Metrics** | SQLite (`echomind.db`) | Stores `companies`, `products`, `feedback_records`, SHA-256 deduplication hashes, `recommendations`, `decisions`, `impact_reports`, `chat_messages`, and `memory_operations`. All numeric counts, frequencies, and sentiment percentages are computed strictly in SQL. |
| **Long-Term Agent Memory** | Hindsight (`hindsight-client==1.3.2`) | Persists extracted atomic facts, entities, and temporal graphs via `Retain`, retrieves product-isolated or company-wide memories via `Recall`, and synthesizes longitudinal patterns via `Reflect`. |
| **AI Inference** | Groq (`openai/gpt-oss-120b` / `qwen/qwen3.8-27b`) + Local Ollama (`qwen2.5:3b`) | Performs structured JSON feedback classification, recommendation wording refinement, and evidence-grounded Q&A synthesis. Automatic fallback to local Ollama when Groq is unconfigured or rate-limited. |
| **API Layer** | FastAPI + Pydantic | REST API with input validation, CORS, pagination/filtering, and Swagger OpenAPI docs at `/docs`. |
| **Executive UI** | React + Vite + Tailwind + Recharts | Company-Wide Dashboard, Individual Product Dashboards, AI Product Improvement Roadmap, Feedback Explorer, Issue Explorer, Decision Tracker, Impact Analysis, Ask Insightrix AI, Memory Explorer, and System Status. |

---

## 2. Database Schema (`backend/app/database.py`)

- **`companies`**: `id`, `name`, `description`, `is_synthetic`, `created_at`
- **`products`**: `id`, `company_name`, `name`, `description`, `is_synthetic`, `created_at`
- **`feedback_records`**: `id`, `company_name`, `product_name`, `customer_name`, `customer_email`, `company`, `channel`, `rating`, `feedback_text`, `created_at`, `content_hash` (UNIQUE), `is_synthetic`, `sentiment`, `feedback_type` (`Complaint`, `Feature Request`, `Requirement`, `Suggestion`, `Praise`, `General Feedback`), `topic`, `category`, `product_area`, `main_point`, `possible_root_cause`, `severity`, `priority`, `customer_impact`, `requested_improvement`, `suggested_action`, `analysis_status`, `analysis_provider`, `recalled_context_json`, `memory_status`, `hindsight_document_id`, `hindsight_error`, `analyzed_at`, `ingested_at`
- **`recommendations`**: `id`, `company_name`, `product_name`, `affected_feature`, `recommendation_kind` (`existing_feature_improvement`, `new_feature_proposal`), `title`, `problem_description`, `what_to_improve`, `implementation_direction`, `why_necessary`, `priority`, `severity`, `customer_impact`, `supporting_count`, `supporting_feedback_ids_json`, `supporting_quotes_json`, `historical_context`, `expected_benefit`, `confidence_level`, `evidence_limitations`, `source_origin`, `status` (`Suggested by AI` → `Under Review` → `Approved` → `In Development` → `Completed` / `Rejected`), `linked_decision_id`, `created_at`, `updated_at`
- **`decisions`**: `id`, `company_name`, `product_name`, `recommendation_id`, `title`, `decision_date`, `related_feedback_ids_json`, `problem_addressed`, `product_area`, `action_taken`, `expected_outcome`, `actual_outcome`, `implementation_notes`, `unresolved_requirements_json`, `status` (`Proposed`, `Approved`, `In Progress`, `Completed`, `Rejected`), `memory_status`, `hindsight_document_id`
- **`impact_reports`**: `id`, `decision_id`, `before_metrics_json`, `after_metrics_json`, `recalled_memories_json`, `hindsight_reflection`, `verdict`, `confidence`, `correlation_vs_causation_note`, `cited_feedback_ids_json`, `created_at`
- **`memory_operations`**: `id`, `operation_type`, `bank_id`, `product_scope`, `query_or_summary`, `related_feedback_ids_json`, `request_payload_json`, `response_summary_json`, `success`, `latency_ms`, `error_message`, `created_at`
- **`chat_messages`**: `id`, `session_id`, `product_scope`, `role`, `content`, `cited_feedback_ids_json`, `recalled_memories_json`, `reflection_text`, `created_at`

---

## 3. Product-Isolated Hindsight Memory Architecture

Insightrix AI enforces strict product boundaries so product-specific queries never pull unrelated products' feedback:
1. **Retain Tagging:** Every feedback record and decision is retained with `tags=["feedback", "company_<slug>", "product_<slug>", ...]` and `metadata={"company_name": ..., "product_name": ..., "feedback_id": ...}`.
2. **Strict Scoped Retrieval:** Product-level `arecall` and `areflect` pass `tags=["product_<slug>"]` with `tags_match="all_strict"`, plus post-retrieval metadata/tag verification in `hindsight_service.py`.
3. **Company-Wide Queries:** Use company tags or unfiltered bank queries to surface cross-product themes while preserving product-specific source citations.

---

## 4. Honesty & Epistemic Guardrails

- **No Fake Memory:** Hindsight failures return HTTP `503` and mark records `memory_status = "failed"` instead of falling back to SQLite search.
- **No Invented Numerics:** All totals, percentages, rankings, and before/after deltas are computed in SQL/Python before LLM interpretation.
- **Correlation vs. Causation:** Before-and-After Impact Analysis explicitly warns that temporal shifts in feedback represent observed association rather than causal proof.
