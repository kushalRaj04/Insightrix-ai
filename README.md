<div align="center">

# Insightrix AI

### **Turn Customer Voices Into Product Intelligence.**

*An AI-powered, multi-product Customer Feedback Intelligence Agent with persistent longitudinal memory (**Hindsight**), deterministic SQL analytics (**SQLite**), evidence-cited product roadmaps, and before-and-after decision impact verification.*

[![Memory Engine: Hindsight](https://img.shields.io/badge/Long--Term%20Memory-Hindsight%20v1.3.2-4f46e5?style=for-the-badge)](https://hindsight.vectorize.io/)
[![LLM: Groq + Local Ollama](https://img.shields.io/badge/AI%20Inference-Groq%20%2B%20Ollama-7c3aed?style=for-the-badge)](https://console.groq.com/)
[![Backend: FastAPI + SQLite](https://img.shields.io/badge/Backend-FastAPI%20%2B%20SQLite-0f766e?style=for-the-badge)](https://fastapi.tiangolo.com/)
[![Frontend: React 18 + Tailwind](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Recharts-0284c7?style=for-the-badge)](https://react.dev/)
[![Tests: 10 Passed](https://img.shields.io/badge/Tests-10%2F10%20Passing-16a34a?style=for-the-badge)](backend/tests)
[![Budget: ₹0 Open-Source](https://img.shields.io/badge/Stack%20Cost-%E2%82%B90%20Open--Source-15803d?style=for-the-badge)](docs/FREE_TIER_COMPLIANCE.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-334155?style=for-the-badge)](LICENSE)

[Why Insightrix AI](#-why-insightrix-ai) • [UI Showcase](#-live-ui-showcase) • [Architecture](#-system-architecture) • [Hindsight Memory Loop](#-hindsight-memory-architecture) • [Judge Demo (2 Min)](#-2-minute-judge-demo-walkthrough) • [Quick Start](#-quick-start-windows--0-stack)

</div>

---

## 🎯 Why Insightrix AI?

Most customer feedback dashboards are **amnesiacs**: they tag a ticket's sentiment today and immediately forget it tomorrow. When customers report *"dashboard loads slowly"* in January, *"weekly reports time out"* in February, and *"analytics tab freezes"* in March, stateless tools miss the escalating regression—and after engineering ships a fix, nobody checks whether post-release customer satisfaction actually improved.

**Insightrix AI closes the Feedback-to-Impact Memory Loop** while enforcing strict product isolation, deterministic math, and epistemic rigor:

| Capability | Ordinary Feedback Dashboards | Standard Vector RAG Chatbots | **Insightrix AI** |
| :--- | :--- | :--- | :--- |
| **Longitudinal Memory** | None (static filters) | Stateless chunk lookup | **Hindsight `Retain` / `Recall` / `Reflect`** across months & entities |
| **Product Boundary Safety** | Manual dropdown filter | Cross-product chunk leakage | **3-layer `product_<slug>` isolation** (`tags_match="all_strict"` + post-filter) |
| **Quantitative Accuracy** | SQL counts only | LLM frequently hallucinates metrics | **100% SQLite-computed counts & deltas**; LLMs only interpret evidence |
| **Actionability** | Ends at charts | Ends at Q&A prose | **AI Roadmap → Approved Decisions → Before/After Impact Analysis** |
| **Scientific Guardrails** | Rarely addressed | Often overclaims causality | Explicit **Correlation ≠ Causation** & `insufficient_data` checks |
| **Memory Authenticity** | N/A | Local vector fallback | **Never fakes memory** — returns `HTTP 503` if Hindsight is offline |

---

## 📸 Live UI Showcase

| Company-Wide Intelligence Dashboard | Isolated Product Dashboard (`CloudDesk Mobile`) |
| :---: | :---: |
| ![Company-Wide Intelligence Dashboard](docs/screenshots/01-company-dashboard.jpg) | ![Individual Product Dashboard](docs/screenshots/02-product-dashboard-mobile.jpg) |

| Hindsight Memory Explorer (`Retain` • `Recall` • `Reflect`) | Ask Insightrix AI (SQLite + Hindsight Grounded Answers) |
| :---: | :---: |
| ![Hindsight Memory Explorer](docs/screenshots/03-memory-explorer.jpg) | ![Ask Insightrix AI](docs/screenshots/04-ask-insightrix.jpg) |

---

## 🏗 System Architecture

Insightrix AI strictly separates **relational numerical truth** (`SQLite WAL`), **long-term semantic & temporal memory** (`Hindsight`), and **natural-language synthesis** (`Groq` with zero-cost local `Ollama` failover):

```mermaid
flowchart LR
    User["Product / Engineering Team"] --> UI["React 18 + Vite + Tailwind + Recharts<br/>(10 Interactive Views)"]
    UI -->|"REST / JSON (/api/*)"| API["FastAPI Backend (8 Modular Routers)<br/>Pydantic v2 + SHA-256 Dedupe"]

    API -->|"Exact KPIs, Counts & Audits"| DB[("SQLite WAL (echomind.db)<br/>8 Relational Tables")]
    API -->|"aretain / arecall / areflect"| HS["Hindsight Server v1.3.2<br/>Product-Scoped TEMPR Memory + pg0"]
    API -->|"Structured JSON & Q&A"| LLM["Groq Free Tier (openai/gpt-oss-120b)<br/>+ qwen/qwen3.8-27b"]

    LLM -. "On 429 / Offline Fallback" .-> Ollama["Local Ollama (qwen2.5:1.5b)<br/>Unlimited ₹0 Inference"]
    HS <-->|"Fact Extraction & Reflect"| Ollama
```

---

## 🧠 Hindsight Memory Architecture

Hindsight (`hindsight-client>=0.4.0` talking to Hindsight `v1.3.2`) is the core memory backbone in [`backend/app/services/hindsight_service.py`](backend/app/services/hindsight_service.py):

1. **Bank Mission Configuration (`acreate_bank` / `aupdate_bank_config`):** Initializes `clouddesk-feedback-intelligence` once per server process (`_INITIALIZED_BANKS` cache) with feedback-extraction and longitudinal-reflection missions, observations, BM25 text search, temporal retrieval, entity graph links, and cross-encoder reranking.
2. **Retain (`aretain` & `aretain_batch`):** Persists feedback (`CD-*`, `FB-*`) and product decisions (`DEC-*`) with exact `document_id`, original ISO `timestamp`, structured `metadata`, and scoped tags (`company_<slug>`, `product_<slug>`, `sentiment_*`, `type_*`).
3. **Recall (`arecall`):** Runs **before** classifying new feedback, **in parallel** across products during AI Roadmap generation, inside Before-and-After Impact Analysis, and in **Ask Insightrix AI**.
4. **Reflect (`areflect`):** Connects cross-month complaint progressions (e.g., Jan slowness → Feb timeouts → Mar freezes) with `include_facts=True` citations, Postgres UUID-to-feedback-ID resolution, pre-recalled context scoping, and automatic **hierarchical 4-memory batch-Reflect fallback** if local LLMs hit token limits.
5. **Strict 3-Layer Product Isolation:** Enforces `product_<slug>` tags on write, `tags_match="all_strict"` on Hindsight queries, and Python `_matches_product_scope` verification so feedback from one product never leaks into another.

---

## ✨ 10 Core Application Modules

1. **Company-Wide Intelligence Dashboard** — SQL-verified KPIs, monthly stacked sentiment trends, sentiment share donut, product leaderboard, cross-product issue detection, emerging themes, and filterable executive brief export.
2. **Individual Product Dashboards** — Strictly isolated analytics per product (`CloudDesk Analytics`, `Helpdesk`, `Billing`, `Mobile`, `Unassigned`) with strengths, weaknesses, unresolved issues, and **Run Hindsight Product Reflect**.
3. **AI Product Improvement Roadmap** — Separates *Existing Feature Fixes* from *New Feature Proposals*, backed by SQLite counts, word-boundary customer quotes, Hindsight history, confidence limitations, and 1-click **Approve as Decision**.
4. **Feedback Explorer & Ingestion** — Manual submission + Bulk CSV upload (`upload-csv`) with Pandas parsing, SHA-256 duplicate blocking (`409 Conflict`), configurable **AI Classification Budget**, and **Sync Pending to Hindsight**.
5. **Root Cause & Issue Explorer** — Clusters multi-month recurring complaints across customers and runs product-scoped **Hindsight Reflect** root-cause narratives.
6. **Product Decision Tracker** — Logs shipped/planned engineering decisions (`Proposed` → `Completed`), allows inline **Edit Outcome / Notes**, and retains decisions into Hindsight.
7. **Before-and-After Impact Analysis** — Splits pre-decision vs. post-decision feedback in SQLite, pairs it with Hindsight `Recall` + `Reflect`, and displays explicit **Correlation vs. Causation** guardrails (`insufficient_data` when `n < 3`).
8. **Ask Insightrix AI** — Company-wide or product-scoped conversational intelligence separating **Factual Findings** (exact tables + clickable `[ID]` citation pills) from **AI Recommendations**.
9. **Hindsight Memory Explorer** — Live `Retain` / `Recall` / `Reflect` reliability telemetry, interactive Recall & Reflect console, paginated bank inspection (`alist_memories`), and full operation audit trail.
10. **Settings & System Status** — Live health probes across Hindsight, Groq + Ollama fallback, SQLite sync progress, and zero-cost setup reference.

---

## 📊 Verified Engineering Proof & Benchmarks

All metrics below were measured directly in our workspace (Windows + RTX 3050 CUDA Ollama `qwen2.5:1.5b` + Hindsight Docker `v1.3.2` + Groq free tier):

| Benchmark / Check | Result | Verification Source |
| :--- | :--- | :--- |
| **Backend Automated Tests (`pytest`)** | **10 / 10 Passed** (`26.87s`) | [`backend/tests/test_api.py`](backend/tests/test_api.py), [`test_hindsight_reflect.py`](backend/tests/test_hindsight_reflect.py) |
| **Frontend Production Build (`vite build`)** | **2,014 modules compiled (`0` errors)** | `npm.cmd run build` (`5.37s`) |
| **AI Improvement Roadmap Generation** | **62.23s → 12.55s (~5.0× faster)** | Parallel product-scoped Recall + single batched LLM pass |
| **Product Issue Explorer Reflect** | **57.50s → 14.99s (~3.8× faster)** | Pre-recalled context + `qwen2.5:1.5b` `NUM_CTX=16384` |
| **Before-and-After Impact Analysis (`DEC-001`)** | **65.18s → 18.83s (~3.5× faster)** | SQL date split + product-isolated Recall & Reflect |
| **Cross-Product Memory Leakage** | **0 leaked facts verified** | `all_strict` tag matching + `_matches_product_scope` |

---

## 🎬 2-Minute Judge Demo Walkthrough (`DEMO DATA`)

The repository ships with **175 clearly labeled synthetic `DEMO DATA` records** for **CloudDesk Corp** across 4 products + `Unassigned` ([`clouddesk_feedback_pre_update.csv`](data/clouddesk_feedback_pre_update.csv) + [`clouddesk_feedback_post_update.csv`](data/clouddesk_feedback_post_update.csv)):

1. **Company Dashboard** → Click **`1. Load Q1 Pre-Update (130)`** to ingest 130 Q1 multi-product complaints into SQLite and batch-retain them in Hindsight.
2. **Product Dashboards & Issue Explorer** → Select `CloudDesk Analytics` and trigger **Hindsight Product Reflect** to watch Hindsight connect Jan slow loads → Feb report timeouts → Mar browser freezes with exact feedback IDs.
3. **AI Roadmap** → Click **`Generate AI Roadmap`** to synthesize prioritized fixes & new feature proposals, then promote one into **Decision Tracker**.
4. **Company Dashboard** → Click **`2. Ship Fix & Load April (45)`** to log Decision **`DEC-001`** (April 1 query optimization) and ingest 45 post-update April records.
5. **Impact Analysis** → Run **`DEC-001` Before-and-After Impact Analysis** to observe the post-fix sentiment recovery, remaining export edge cases, and the explicit **Correlation vs. Causation** assessment.
6. **Ask Insightrix AI & Memory Explorer** → Ask *"What should we improve in our products next?"* and inspect live `Retain` / `Recall` / `Reflect` audit logs in **Memory Explorer**.

---

## 🚀 Quick Start (Windows / ₹0 Stack)

### 1. Configure Environment
```powershell
Copy-Item .env.example .env
```
Add your free Groq key (`GROQ_API_KEY=` from [console.groq.com](https://console.groq.com)) or set `LLM_PROVIDER=ollama` for 100% offline execution. **Never commit `.env`.**

### 2. Start Local Ollama (`₹0` Unlimited LLM for Hindsight + Fallback)
```powershell
winget install Ollama.Ollama
ollama pull qwen2.5:1.5b
$env:OLLAMA_HOST = "0.0.0.0:11434"
ollama serve
```

### 3. Start Official Open-Source Hindsight via Docker
```powershell
docker compose up -d hindsight
```
- **Hindsight API:** `http://127.0.0.1:8888` | **Control Plane UI:** `http://127.0.0.1:9999`

### 4. Start FastAPI Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
- **Swagger API Docs:** `http://127.0.0.1:8000/docs`

### 5. Start React Frontend
```powershell
cd frontend
npm.cmd install
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```
- **Application UI:** `http://127.0.0.1:5173/`

### 6. Run Tests & Production Build Check
```powershell
cd backend; .\.venv\Scripts\python.exe -m pytest -v
cd ..\frontend; npm.cmd run build
```

---

## 📂 Repository Structure

```text
Insightrix-ai/
├── .github/workflows/ci.yml        # Automated CI (pytest + Vite production build)
├── docker-compose.yml              # Zero-cost Hindsight (pg0 + Ollama) & Backend orchestration
├── render.yaml                     # Optional free-tier Render deployment blueprint
├── .env.example                    # Safe environment configuration template
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py                 # FastAPI entrypoint, CORS, SQLite lifespan init
│   │   ├── config.py & database.py # Typed settings & 8-table SQLite WAL schema
│   │   ├── schemas.py              # Pydantic v2 request/response contracts
│   │   ├── routers/                # 8 modular routers (feedback, analytics, recommendations, decisions, chat, memory, demo, health)
│   │   └── services/               # HindsightService, LLMService, RecommendationService, ImpactService, FeedbackService, DemoService
│   └── tests/                      # 10 automated integration & unit tests
├── frontend/
│   ├── public/favicon.svg
│   ├── vercel.json                 # Optional free-tier Vercel SPA config
│   └── src/
│       ├── api/client.js           # Centralized API client
│       ├── components/             # Sidebar, AIProgressPanel, MarkdownProse, CommandPalette, FeedbackDetailModal, etc.
│       └── pages/                  # All 10 functional application pages
├── data/                           # 175-record synthetic CloudDesk dataset + generator script
└── docs/
    ├── ARCHITECTURE.md             # Schema & 3-layer product-isolation design
    ├── API.md                      # REST API endpoint reference
    ├── HACKATHON_COMPLIANCE.md     # Hindsight, Promo Code (MEMHACK1218), Community Slack & Band AI Desktop status
    ├── FREE_TIER_COMPLIANCE.md     # Complete ₹0 zero-budget verification
    ├── DEPLOYMENT.md               # Free Render + Vercel + Hindsight Cloud guide
    ├── TEAM_HANDOVER.md            # Teammate onboarding & demo runbook
    ├── learning-guide/             # 12-chapter complete technical developer handbook
    ├── screenshots/                # Live UI screenshots
    └── submission/                 # Technical article, demo script, posts & submission checklist
```

---

## 📚 Documentation & Compliance

- [System Architecture & Database Schema](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [Hackathon Compliance (Hindsight + Band AI + Credits)](docs/HACKATHON_COMPLIANCE.md)
- [Free-Tier ₹0 Compliance Report](docs/FREE_TIER_COMPLIANCE.md)
- [Complete Setup & Troubleshooting (Windows)](docs/learning-guide/SETUP_AND_TROUBLESHOOTING.md)
- [Developer Learning & Architecture Handbook (12 Guides)](docs/learning-guide/README.md)
- [Team Handover Runbook](docs/TEAM_HANDOVER.md)
- [Deployment Guide (Render + Vercel)](docs/DEPLOYMENT.md)

## 📄 License

MIT — see [LICENSE](LICENSE).
