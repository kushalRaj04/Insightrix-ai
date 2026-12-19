# Insightrix AI — Customer-Driven Business & Product Intelligence Agent

> **"Turn Customer Voices Into Product Intelligence."**

Insightrix AI is a **multi-company, multi-product Customer Feedback Intelligence Platform** built at **₹0 cost**. It collects customer reviews, complaints, feature requests, requirements, suggestions, and support tickets across products, retains persistent longitudinal memory in **Hindsight**, computes exact metrics in **SQLite**, generates evidence-backed **Product Improvement Roadmaps**, tracks **Product Decisions**, runs **Before-and-After Impact Analysis**, and answers questions through **Ask Insightrix AI**.

- **GitHub Repository:** https://github.com/kushalRaj04/echomind-ai

---

## Core Capabilities

1. **Multi-Company & Multi-Product Architecture:** Separates feedback, Hindsight memories, decisions, and dashboards per product (plus `Unassigned` support), while aggregating company-wide intelligence without inventing unsupported business metrics.
2. **Company-Wide Intelligence Dashboard:** SQL-calculated KPIs, sentiment trends, products receiving the most negative feedback, common complaints, requested features, recurring requirements, emerging themes, cross-product issues, severe problems, and filterable views (`product`, `date range`, `sentiment`, `category`, `source`).
3. **Individual Product Dashboards:** Dedicated view per product showing strengths, weaknesses, sentiment trends, recurring complaints, feature requests, customer requirements, unresolved problems, Hindsight historical needs, AI recommendations, and tracked decisions.
4. **AI-Powered Product Improvement Intelligence:** Discovers improvement opportunities and distinct new feature proposals backed by SQL counts, supporting feedback IDs, customer quotes, Hindsight history, confidence/limitations, and one-click promotion to tracked Product Decisions.
5. **Hindsight Memory Engine (Product-Isolated):** Genuine `Retain`, `Recall`, and `Reflect` integration (`hindsight-client==1.3.2`) with strict `product_<slug>` tag isolation and a dedicated **Memory Explorer**.
6. **Before-and-After Impact Analysis:** Evaluates feedback before and after product improvements with SQL counts + Hindsight `Recall` & `Reflect` and explicit **Correlation ≠ Causation** guardrails.
7. **Ask Insightrix AI:** Company-wide or product-scoped conversational intelligence separating **Factual Findings** (with feedback ID citations) from **AI Recommendations**.

---

## Technology Stack (₹0 Budget)

- **Long-Term Agent Memory:** Open-Source [Hindsight](https://hindsight.vectorize.io/) (`ghcr.io/vectorize-io/hindsight:latest`, `hindsight-client==1.3.2`) backed by local **Ollama** (`qwen2.5:3b`, unlimited ₹0) or Hindsight Cloud.
- **AI Classification & Synthesis:** **Groq** free tier (`openai/gpt-oss-120b` / `qwen/qwen3.8-27b`) with automatic **Ollama** (`qwen2.5:3b`) local fallback.
- **Backend:** Python, FastAPI, SQLite, Pandas, Pydantic.
- **Frontend:** React, Vite, Tailwind CSS, Recharts, Lucide icons.

---

## Exact Windows Setup & Run Commands (₹0 Local Ollama + Docker Hindsight)

### 1. Configure `.env`
```powershell
Copy-Item .env.example .env
```
Add your free Groq key (`GROQ_API_KEY=` from `https://console.groq.com`) or leave `LLM_PROVIDER=ollama` for 100% offline execution.

### 2. Start Local Ollama (Unlimited ₹0 LLM for Hindsight + Fallback)
```powershell
winget install Ollama.Ollama
ollama pull qwen2.5:3b
$env:OLLAMA_HOST = "0.0.0.0:11434"
ollama serve
```

### 3. Start Official Open-Source Hindsight Docker Container
```powershell
docker run -d --name echomind-hindsight `
  --add-host=host.docker.internal:host-gateway `
  -p 8888:8888 -p 9999:9999 `
  -e HINDSIGHT_API_LLM_PROVIDER=ollama `
  -e HINDSIGHT_API_LLM_BASE_URL=http://host.docker.internal:11434/v1 `
  -e HINDSIGHT_API_LLM_MODEL=qwen2.5:3b `
  -e HINDSIGHT_API_LLM_OLLAMA_NUM_CTX=12288 `
  -e HINDSIGHT_API_RECALL_MAX_TOKENS=900 `
  -e HINDSIGHT_API_RETAIN_EXTRACTION_MODE=chunks `
  -e HINDSIGHT_API_RETAIN_MAX_COMPLETION_TOKENS=3200 `
  -e HINDSIGHT_API_REFLECT_MAX_COMPLETION_TOKENS=2200 `
  -e HINDSIGHT_API_RETAIN_LLM_TIMEOUT=180.0 `
  -e HINDSIGHT_API_REFLECT_LLM_TIMEOUT=120.0 `
  -e HINDSIGHT_API_RETAIN_LLM_MAX_CONCURRENT=1 `
  -e HINDSIGHT_API_REFLECT_LLM_MAX_CONCURRENT=1 `
  -v hindsight_pg0:/home/hindsight/.pg0 `
  ghcr.io/vectorize-io/hindsight:latest
```
- Hindsight API: `http://127.0.0.1:8888` | Control Plane UI: `http://127.0.0.1:9999`

### 4. Start FastAPI Backend
```powershell
cd backend
.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
- Swagger Docs: `http://127.0.0.1:8000/docs`

### 5. Start React Frontend
```powershell
cd frontend
npm install
npm run dev
```
- Application UI: `http://127.0.0.1:5173`

---

## Multi-Product CloudDesk Corp Demo (`DEMO DATA` — 175 Synthetic Records)

All records in `data/clouddesk_feedback_pre_update.csv` (`130` Q1 records) and `data/clouddesk_feedback_post_update.csv` (`45` April records) across **CloudDesk Analytics**, **CloudDesk Helpdesk**, **CloudDesk Billing**, **CloudDesk Mobile**, and **Unassigned** are clearly labeled **synthetic DEMO DATA**.

1. **Company Dashboard** → Click **1. Load Q1 Pre-Update (130)** to ingest Q1 feedback across all CloudDesk products and retain into Hindsight.
2. **Product Dashboards** → Switch between `CloudDesk Analytics`, `CloudDesk Billing`, `CloudDesk Mobile`, `CloudDesk Helpdesk` and trigger **Hindsight Product Reflect**.
3. **AI Recommendations** → Click **Generate AI Roadmap** to produce prioritized existing-feature fixes and new-feature proposals, then approve one into **Decision Tracker**.
4. **Company Dashboard** → Click **2. Ship Fix & Load April (45)** to record `DEC-001` (`CloudDesk Analytics`) and ingest April post-update feedback.
5. **Impact Analysis** → Run `DEC-001` Before-and-After Impact Analysis to view SQL deltas, Hindsight Reflect comparison, and correlation-vs-causation notes.
6. **Ask Insightrix AI** → Ask *"What should we improve in our products next, based on everything our customers have told us?"* at company-wide or product level.

---

## Screenshots

| Company-Wide Intelligence Dashboard | Individual Product Dashboard |
| :---: | :---: |
| ![Company-Wide Intelligence Dashboard](docs/screenshots/01-company-dashboard.jpg) | ![Individual Product Dashboard](docs/screenshots/02-product-dashboard-mobile.jpg) |

| Hindsight Memory Explorer | Ask Insightrix AI |
| :---: | :---: |
| ![Hindsight Memory Explorer](docs/screenshots/03-memory-explorer.jpg) | ![Ask Insightrix AI](docs/screenshots/04-ask-insightrix.jpg) |

---

## Documentation

- [Architecture & Database Schema](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [Team Handover Guide](docs/TEAM_HANDOVER.md)
- [Free-Tier ₹0 Compliance](docs/FREE_TIER_COMPLIANCE.md)
- [Hackathon Compliance](docs/HACKATHON_COMPLIANCE.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Screenshots Folder](docs/screenshots)

## License

MIT — see [LICENSE](LICENSE).
