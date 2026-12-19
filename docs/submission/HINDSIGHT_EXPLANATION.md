# How Hindsight Retain, Recall, and Reflect Work in Insightrix AI

Insightrix AI uses the official Python SDK (`hindsight-client==1.3.2`) in `backend/app/services/hindsight_service.py` to implement a real, persistent **Feedback-to-Impact Memory Loop**. SQLite never replaces or simulates Hindsight—SQLite stores relational records and audit logs, while Hindsight owns all long-term agent memory.

---

## 1. Memory Bank Setup (`acreate_bank`)

When Insightrix AI first connects to Hindsight (either open-source Docker at `http://localhost:8888` or Hindsight Cloud at `https://api.hindsight.vectorize.io`), it initializes bank `clouddesk-feedback-intelligence` with:
- **`retain_mission`**: Steers fact extraction toward customer pain points, affected CloudDesk product areas, sentiment, timestamps, and product decisions while preserving source feedback IDs.
- **`reflect_mission`**: Steers synthesis toward longitudinal pattern discovery across months, root cause hypotheses, exact feedback ID citations, and correlation-vs-causation rigor.
- **Enabled Retrieval Arms**: `enable_observations=True`, `enable_text_search=True` (BM25), `enable_temporal_retrieval=True`, `enable_graph_retrieval=True`, `enable_reranking=True`.

---

## 2. Retain (`aretain` & `aretain_batch`)

Every meaningful customer feedback record and product decision is retained in Hindsight:
- **Source Traceability (`document_id`)**: Feedback IDs (`CD-0001`, `FB-0001`) and Decision IDs (`DEC-001`) are passed directly as `document_id` with `update_mode="replace"`, enabling clean upserts and exact source citations during retrieval.
- **Temporal Grounding (`timestamp`)**: Each record's original `created_at` or `decision_date` (ISO 8601) is stored so Hindsight's temporal retrieval understands *when* complaints occurred relative to product releases.
- **Scoping (`tags` & `metadata`)**: Records carry tags like `feedback`, `channel_support_ticket`, `area_dashboard_analytics`, `sentiment_negative`, or `decision`.
- **What Hindsight Does**: Behind the scenes, Hindsight extracts atomic `world`, `experience`, and `observation` facts and links entities (customers, features, symptoms) across time.

---

## 3. Recall (`arecall`)

Insightrix AI calls `client.arecall(..., budget=..., include_entities=True, trace=True)` in three places:
1. **Before Analyzing New Feedback (`FeedbackService.process_feedback_item`)**: Retrieves prior related memories so Groq classifies each new complaint in light of historical context rather than in isolation.
2. **During Conversational Q&A (`Ask Insightrix AI`)**: Retrieves relevant historical memories and extracts `source_feedback_id` citations.
3. **During Before-and-After Impact Analysis (`ImpactService.analyze_decision_impact`)**: Recalls pre-decision complaints for the target product area and problem statement.

---

## 4. Reflect (`areflect`)

Insightrix AI calls `client.areflect(..., include_facts=True, include_tool_calls=True)` whenever multi-record synthesis is needed:
1. **Root Cause & Issue Explorer (`POST /api/analytics/issues/reflect`)**: Synthesizes how seemingly separate complaints across months (e.g., Jan slow dashboard → Feb slow reports → Mar analytics freeze) point to a shared architectural bottleneck.
2. **Ask Insightrix AI (`POST /api/chat/ask`)**: Reasons across accumulated feedback and tracked product decisions before Groq formats the final cited answer.
3. **Before-and-After Impact Analysis (`POST /api/decisions/{id}/impact`)**: Compares pre-decision complaints against post-decision feedback in memory, returning both synthesized reasoning and `based_on` evidentiary facts.

---

## 5. Judge Visibility (`Memory Explorer`)

All `bank_init`, `retain`, `recall`, and `reflect` calls are logged in `memory_operations` (with latency, status, and linked feedback IDs) and displayed alongside live `alist_memories` results and an interactive Recall/Reflect console in the **Memory Explorer** screen.
