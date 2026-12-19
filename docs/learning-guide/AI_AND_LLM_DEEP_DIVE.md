# AI and LLM Deep Dive

This guide explains how Large Language Models (LLMs), classification prompts, recommendation synthesis, Groq Cloud, and local Ollama work inside `backend/app/services/groq_service.py` and `recommendation_service.py`.

---

## 1. Core Concepts in Plain English

- **LLM (Large Language Model):** A neural network trained on massive text corpora to predict and generate structured language, summarize patterns, and follow JSON instructions.
- **Inference:** Sending a prompt (input tokens) to a trained model and getting generated text back (output tokens). Insightrix AI runs **inference only**—we do not fine-tune or train weights.
- **Prompt Engineering:** Designing exact system instructions, output schemas, and grounding rules so the model outputs valid JSON and never invents fake statistics.
- **AI Classification:** Converting messy unstructured customer sentences (*"Export hangs at 95% every Monday morning"*) into structured labels (`sentiment="negative"`, `feedback_type="Complaint"`, `product_area="Reporting & Exports"`, `severity="high"`, `topic="Export Hangs"`).

---

## 2. How `LLMService` Works (`backend/app/services/groq_service.py`)

`LLMService._chat_completion` implements a zero-cost priority chain:

```mermaid
flowchart LR
    Call["_chat_completion(messages, json_mode, max_tokens)"] --> Check{"LLM_PROVIDER == 'ollama'?"}
    Check -- "Yes" --> Ollama["_call_ollama()<br/>http://127.0.0.1:11434/v1<br/>Model: qwen2.5:1.5b (or .env override)"]
    Check -- "No (groq)" --> Try1["1. Groq Primary<br/>openai/gpt-oss-120b"]
    Try1 -- "Error / 429 TPM limit" --> Try2["2. Groq Fallback<br/>qwen/qwen3.8-27b"]
    Try2 -- "Error / 429 TPM limit" --> Ollama
```

### Why Different Models Are Used

| Role | Provider & Model | Why Chosen |
|---|---|---|
| **Insightrix AI Classification, Roadmap Refinement & Chat Synthesis** | **Groq `openai/gpt-oss-120b`** (primary), **`qwen/qwen3.8-27b`** (fallback) | Large reasoning capacity produces cleaner JSON root causes and well-structured Markdown tables/answers when within Groq's free `8,000 TPM` limit |
| **Insightrix AI Zero-Cost Offline Failover** | **Local Ollama (`qwen2.5:1.5b` / `qwen2.5:3b`)** | Guarantees the app keeps working at `₹0` even without internet or when Groq throws HTTP `429` |
| **Hindsight Internal Memory Extraction & Reflect** | **Local Ollama (`qwen2.5:1.5b`, CUDA GPU)** | Hindsight `Retain` & `Reflect` consume 4,000–12,000+ tokens across multiple calls—Groq's free `8,000 TPM` limit triggers `429`, whereas local Ollama gives unlimited tokens at `₹0` and `~12–21s` latency on RTX 3050 |

*(Important implementation detail: Reasoning models like `openai/gpt-oss-120b` spend tokens on internal thinking before emitting JSON, so `analyze_feedback` uses `max_tokens=1600` to avoid empty truncated JSON in `json_mode=True`.)*

---

## 3. Exact AI Workflows in Source Code

### A. Structured Feedback Classification (`LLMService.analyze_feedback`)
1. **Inputs:** Single feedback row (`id`, `company_name`, `product_name`, `created_at`, `channel`, `customer_name`, `rating`, `feedback_text`) + up to **6 recalled same-product Hindsight memories** (`recalled_summary`).
2. **System Prompt Rules (`groq_service.py:235-254`):** Demands strictly 1 JSON object with 12 keys (`sentiment`, `feedback_type`, `topic`, `category`, `product_area`, `main_point`, `possible_root_cause`, `severity`, `priority`, `customer_impact`, `requested_improvement`, `suggested_action`) and explicitly warns: *"Never invent numbers, customer counts, or facts not present in the feedback."*
3. **Parsing & Guardrails (`_extract_json_object` + allowlists):**
   - Strips markdown ` ```json ... ``` ` fences if present and extracts `{...}`.
   - Validates `sentiment` against `{"positive", "negative", "neutral"}`, `severity`/`priority` against `{"critical", "high", "medium", "low"}`, and `feedback_type` against the 6 allowed labels.
   - Records `analysis_provider` (e.g., `groq:openai/gpt-oss-120b` or `ollama:qwen2.5:1.5b`) right in SQLite!

### B. Root Cause & Recommendation Generation (`RecommendationService`)
1. **Deterministic SQL Clustering First (`recommendation_service.py:220-235`):** Groups records by `(product_name, product_area, kind)` where `kind` is `new_feature_proposal` vs `existing_feature_improvement`. Priority/severity is scored deterministically in `_score_priority` from feedback count, critical count, high count, and negative ratio—**never guessed by the LLM**.
2. **Parallel Hindsight Recall (`asyncio.gather`):** Fetches up to 4 clean word-boundary `Quote:` excerpts per product in parallel.
3. **Single Batched LLM Refinement (`recommendation_service.py:396-430`):** Sends up to 12 drafted clusters in **one single LLM call** asking for concise `title`, `problem_description`, `what_to_improve`, `implementation_direction`, and `expected_benefit`. If the LLM fails or hits rate limits, the SQL-grounded templates are kept safely!

### C. Grounded Chat Synthesis (`LLMService.synthesize_chat_answer`)
- Injects: exact SQLite `metrics_context` (company & per-product counts, tracked decisions), `recommendations_context`, Hindsight `reflection_text`, top 10 `recalled_memories`, and up to 16 full `cited_feedback_records`.
- Instructs the LLM to separate **Factual Findings** (exact numbers + `[FEEDBACK_ID]` citations) from **AI Recommendations** and to distinguish **correlation from causation**.
- Returns Markdown (`**bold**`, bullet lists, tables) rendered safely into interactive HTML & clickable ID pills by `MarkdownProse.jsx`.

---

## 4. Cloud Inference vs Local Inference Tradeoffs

| Factor | Groq Cloud (Free Tier) | Local Ollama (`qwen2.5:1.5b` on RTX 3050) |
|---|---|---|
| **Cost** | ₹0 (Free tier, `8,000 TPM`, `100 RPM` verified via response headers) | ₹0 forever (uses local GPU/electricity) |
| **Speed** | ~0.5–2s per small prompt | ~1–4s per pass on CUDA GPU (`12–21s` for full Hindsight Reflect) |
| **Weakness** | Hits `HTTP 429` quickly on large batches/contexts (>8k tokens/min) | Falls back to slow CPU if GPU memory drops or VRAM unavailable; smaller 1.5B/3B models need tighter prompts |
| **Privacy** | Feedback text sent over HTTPS to Groq API | 100% local on user machine |
