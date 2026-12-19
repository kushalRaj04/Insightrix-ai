# Complete System Architecture

Insightrix AI separates **deterministic numeric analytics** (handled strictly by SQLite) from **longitudinal semantic memory** (handled by Hindsight) and **qualitative natural-language classification/synthesis** (handled by Groq with automatic Ollama failover).

---

## 1. End-to-End Architecture Diagram (Verified Against Actual Code)

```mermaid
flowchart LR
    User["User / Product Team<br/>(Browser)"]

    subgraph Frontend["Frontend — React + Vite + Tailwind + Recharts (127.0.0.1:5173)"]
        UI["10 Pages + FeedbackDetailModal<br/>(App.jsx & pages/*)"]
        Client["fetch API Client<br/>(src/api/client.js)"]
        Proxy["Vite Dev Proxy<br/>/api -> 127.0.0.1:8000"]
        UI --> Client --> Proxy
    end

    subgraph Backend["Backend — FastAPI + Python (127.0.0.1:8000)"]
        Routers["8 FastAPI Routers<br/>feedback, analytics, recommendations,<br/>decisions, chat, memory, demo, health"]
        Services["Service Layer<br/>FeedbackService, RecommendationService,<br/>ImpactService, DemoService,<br/>HindsightService, LLMService"]
        Routers --> Services
    end

    subgraph LocalDB["Relational Truth — SQLite WAL (backend/echomind.db)"]
        SQLite[("8 SQLite Tables<br/>feedback_records, recommendations,<br/>decisions, impact_reports, companies,<br/>products, memory_operations, chat_messages")]
    end

    subgraph CloudOrLocalLLM["AI Classification & Synthesis (LLMService)"]
        Groq["Groq Cloud API<br/>1. openai/gpt-oss-120b<br/>2. qwen/qwen3.8-27b"]
        OllamaFB["Local Ollama Fallback<br/>(127.0.0.1:11434/v1)"]
        Groq -. "On missing key / 429 / error" .-> OllamaFB
    end

    subgraph HindsightRuntime["Long-Term Memory Engine — Docker Container (echomind-hindsight)"]
        HAPI["Hindsight Server v1.3.2<br/>API :8888 | UI :9999<br/>Retain / Recall / Reflect"]
        PG0[("Embedded Postgres pg0<br/>(hindsight_pg0 Docker Volume)<br/>Facts, Embeddings, Observations, Graph")]
        HAPI <--> PG0
    end

    OllamaHost["Host Ollama Server (0.0.0.0:11434)<br/>qwen2.5:1.5b / qwen2.5:3b<br/>NVIDIA RTX 3050 CUDA0 GPU"]

    User <--> UI
    Proxy <-->|"REST / JSON over HTTP"| Routers
    Services <-->|"SQL queries, SHA-256 dedupe, exact KPIs"| SQLite
    Services <-->|"analyze_feedback, roadmap JSON, chat synthesis"| Groq
    Services <-->|"aretain / aretain_batch / arecall / areflect / alist_memories"| HAPI
    HAPI <-->|"http://host.docker.internal:11434/v1<br/>Fact extraction & Reflect reasoning"| OllamaHost
    OllamaFB --- OllamaHost
```

---

## 2. How Every Connection Works & What Data Travels Over It

### 1. User <-> React Frontend (`http://127.0.0.1:5173`)
- **What travels:** Form inputs (manual feedback, CSV file bytes, decision records, natural-language chat questions, filters) go into React component state; JSON responses render as KPI cards, Recharts stacked bar/donut charts, clickable feedback ID chips, Markdown prose, and tables.
- **How UI stays responsive:** During long AI/Hindsight requests, `AIProgressPanel.jsx` renders a multi-stage animated pipeline (`SQLite Filtering -> Hindsight Recall -> Hindsight Reflect -> Cited Output`), an elapsed timer, and skeleton placeholders.

### 2. React (`client.js`) <-> FastAPI Backend (`http://127.0.0.1:8000`)
- **What travels:** HTTP `GET`, `POST`, `PATCH`, `DELETE` requests to `/api/*` using `Content-Type: application/json` (or `multipart/form-data` for CSV uploads).
- **Dev vs Production routing:** In local development, `frontend/vite.config.js` proxies `/api` to `http://127.0.0.1:8000`. In separate-origin hosting, `VITE_API_BASE_URL` configures the full backend origin (`CORSMiddleware` in `main.py`).

### 3. FastAPI Services <-> SQLite (`backend/echomind.db`)
- **What travels:** Normalized feedback rows, SHA-256 `content_hash` values, classification metadata, recommendations, decisions, impact report JSON snapshots, chat turns, and every Hindsight operation's latency & success/failure audit log (`memory_operations`).
- **Critical rule:** SQLite owns **100% of counts, sums, averages, and percentages**. Neither Groq nor Hindsight is trusted to invent numeric KPIs.

### 4. `FeedbackService` / `RecommendationService` / `Chat` <-> `LLMService` (`groq_service.py`)
- **What travels:**
  - *For Classification:* Feedback text + product/channel metadata + up to 6 recalled same-product Hindsight memories -> returns strict JSON (`sentiment`, `feedback_type`, `topic`, `category`, `product_area`, `main_point`, `possible_root_cause`, `severity`, `priority`, `customer_impact`, `requested_improvement`, `suggested_action`).
  - *For Roadmap Refinement:* Grouped SQL problem clusters -> returns refined `title`, `problem_description`, `what_to_improve`, `implementation_direction`, `expected_benefit`.
  - *For Ask Insightrix AI:* Question + exact SQLite `metrics_context` + Hindsight `Reflect`/`Recall` outputs + active recommendations + cited SQLite records -> returns structured answer separating **Factual Findings** from **AI Recommendations**.
- **Fallback path:** `openai/gpt-oss-120b` (Groq) -> `qwen/qwen3.8-27b` (Groq) -> local Ollama (`127.0.0.1:11434/v1`).

### 5. `HindsightService` (`hindsight_service.py`) <-> Hindsight Container (`127.0.0.1:8888`)
- **What travels:**
  - **`acreate_bank` / `aupdate_bank_config`:** Cached per `(base_url, bank_id)` in `_INITIALIZED_BANKS` so bank initialization runs once per backend process.
  - **`aretain` / `aretain_batch`:** Sends formatted multi-line feedback/decision text (`content`), ISO `timestamp`, `document_id` (`CD-0001`, `DEC-001`), structured `metadata`, and `tags` (`company_*`, `product_*`, `channel_*`, `sentiment_*`, `type_*`).
  - **`arecall`:** Sends natural-language query + strict `tags` (`all_strict`) + `max_tokens` -> receives ranked semantic/BM25/temporal/graph facts + feedback IDs.
  - **`areflect`:** First pre-recalls 8–12 tight product-scoped memories via `arecall`, injects them as focused `context`, and calls `client.areflect(...)` with `tags_match='all_strict'` -> returns synthesized prose + `based_on` ground-truth facts.

### 6. Hindsight Container <-> Host Ollama (`http://host.docker.internal:11434/v1`)
- **What travels:** Hindsight's internal fact extractor (during `Retain`) and its 2-iteration agentic synthesizer (during `Reflect`) send OpenAI-compatible `/chat/completions` prompts to your local Ollama server running `qwen2.5:1.5b` on the NVIDIA RTX 3050 CUDA GPU (`num_ctx=16384`).
- **Why Docker uses `host.docker.internal`:** Inside Docker's Linux bridge network, `localhost` points to the container itself; `--add-host=host.docker.internal:host-gateway` routes container requests out to Windows port `11434`, which is why Ollama binds to `0.0.0.0:11434`.

---

## 3. Corrected Architecture Flow vs Idealized Flows

If you compare the simplified conceptual loop against what **actually executes in code**:

1. **Manual Feedback** does **Recall -> Classify -> Store in SQLite -> Hindsight Retain** (so historical same-product memories already inform classification!).
2. **Bulk CSV Upload** skips per-row Recall for speed: **Validate & Insert into SQLite (deduped) -> Concurrent AI Classification (`asyncio.Semaphore(3)`, up to `max_ai_rows`) -> Batch Hindsight Retain in chunks of 20**.
3. **AI Roadmap Generation** does **SQL Clustering -> Parallel Product-Scoped Hindsight `Recall` -> Single Batched LLM Refinement -> SQLite Upsert** (it intentionally skips heavy `Reflect` so roadmap synthesis finishes in ~12.5s instead of 60s+).
4. **Before-and-After Impact Analysis** does **SQL Date-Split (`< decision_date` vs `>= decision_date`) -> Product-Scoped Hindsight `Recall` -> Bounded Hindsight `Reflect` -> Rule-based Verdict (`improved`/`mixed`/`no_change`/`worsened`/`insufficient_data`) + Causation Disclaimer -> Persist to `impact_reports`**.
