# Insightrix AI — Team Handover Guide

> **Scope:** Complete technical guide for teammates to install, configure, run, verify, and demonstrate **Insightrix AI** (*Turn Customer Voices Into Product Intelligence.*) locally at **₹0 cost**.

---

## 1. Repository Overview

Location: `echomind-ai/`

- `backend/` — FastAPI API, SQLite persistence, Groq/Ollama LLM analysis, and genuine Hindsight SDK (`hindsight-client==1.3.2`) integration.
- `frontend/` — React + Vite + Tailwind CSS + Recharts + Lucide dashboard UI.
- `data/` — Synthetic CloudDesk demonstration datasets (`130` Q1 pre-update records + `45` April post-update records = `175` total) and generator script.
- `docs/` — Architecture, API reference, Free-Tier ₹0 compliance, Hackathon compliance, and teammate submission drafts (`docs/submission/`).

---

## 2. Prerequisites (All Free / Open-Source)

1. **Python 3.11+** (or `uv`, already configured with `.venv` in `backend/.venv`)
2. **Node.js LTS (v20+) & npm** — [https://nodejs.org](https://nodejs.org)
3. **Git** — [https://git-scm.com](https://git-scm.com)
4. **Docker Desktop** (for running official open-source Hindsight locally at ₹0) — OR a free **Hindsight Cloud** account (`https://ui.hindsight.vectorize.io` with promo code `MEMHACK1218` for $50 credits).
5. **Groq Free API Key** (no credit card required) — [https://console.groq.com](https://console.groq.com).
   *(Alternative ₹0 offline fallback: install [Ollama](https://ollama.com) locally and set `LLM_PROVIDER=ollama`.)*

---

## 3. Environment Configuration (`.env`)

Copy `.env.example` to `.env` in the repository root (`echomind-ai/.env`) and fill in your keys:

```powershell
Copy-Item .env.example .env
```

### Option A: Open-Source Hindsight (Local Docker — ₹0 Forever)
```env
HINDSIGHT_BASE_URL=http://localhost:8888
HINDSIGHT_API_KEY=
HINDSIGHT_BANK_ID=clouddesk-feedback-intelligence
LLM_PROVIDER=groq
GROQ_API_KEY=gsk_your_free_groq_key_here
GROQ_MODEL=openai/gpt-oss-120b
```

### Option B: Hindsight Cloud ($50 Hackathon Credits via `MEMHACK1218`)
```env
HINDSIGHT_BASE_URL=https://api.hindsight.vectorize.io
HINDSIGHT_API_KEY=your_hindsight_cloud_api_key_here
HINDSIGHT_BANK_ID=clouddesk-feedback-intelligence
LLM_PROVIDER=groq
GROQ_API_KEY=gsk_your_free_groq_key_here
GROQ_MODEL=openai/gpt-oss-120b
```

> **Security Rule:** Never commit `.env` or `*.db` files to GitHub. Both are excluded in `.gitignore`.
>
> **Important Groq Free-Tier Note (Observed):** Groq free-tier accounts cap models at ~8,000 TPM and 100 RPD. Running local Hindsight `Reflect` (multi-step tool calls) or retaining 175 records via Groq's free tier hits `429` token/day limits. For full 175-record demos and `Reflect`, use **Option A with local Ollama** (`HINDSIGHT_API_LLM_PROVIDER=ollama`, ₹0 unlimited) or **Option B (Hindsight Cloud with `MEMHACK1218` credits)**.

---

## 4. Running Locally (3 Terminals)

### Terminal 1 — Start Official Open-Source Hindsight (skip if using Hindsight Cloud)
```powershell
docker run --rm -p 8888:8888 -p 9999:9999 `
  -e HINDSIGHT_API_LLM_PROVIDER=groq `
  -e HINDSIGHT_API_LLM_MODEL=openai/gpt-oss-120b `
  -e HINDSIGHT_API_LLM_GROQ_SERVICE_TIER=on_demand `
  -e HINDSIGHT_API_LLM_API_KEY=<YOUR_GROQ_API_KEY> `
  -v hindsight_pg0:/home/hindsight/.pg0 `
  ghcr.io/vectorize-io/hindsight:latest
```
- Hindsight API: `http://localhost:8888`
- Hindsight Control Plane UI: `http://localhost:9999`

### Terminal 2 — Start FastAPI Backend
```powershell
cd echomind-ai\backend
.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
- Swagger API Docs: `http://127.0.0.1:8000/docs`
- Health Check: `http://127.0.0.1:8000/api/health`

### Terminal 3 — Start React Frontend
```powershell
cd echomind-ai\frontend
npm install
npm run dev
```
- Web App: `http://127.0.0.1:5173`

---

## 5. Step-by-Step Live CloudDesk Demonstration Script

1. Open `http://127.0.0.1:5173` and click **Settings & Status** in the sidebar.
   - Verify **Hindsight Memory Engine** shows **Connected** and **Groq LLM** shows **Ready**.
2. Go to **Dashboard** and click **1. Load Q1 Pre-Update (130)**.
   - Ingests 130 synthetic Jan–Mar 2026 CloudDesk records into SQLite and batch-retains them into Hindsight (`aretain_batch`).
3. Open **Issue Explorer** and click **Hindsight Reflect** on `Dashboard & Analytics`.
   - Show judges how Hindsight connects Jan slow dashboard reports → Feb report timeouts → Mar browser freezes, citing exact feedback IDs.
4. Open **Ask Insightrix AI** and click `"What problems have been repeatedly reported?"`.
   - Show grounded reasoning + clickable feedback IDs + recalled Hindsight memories.
5. Go to **Feedback Hub**, submit one live manual feedback record (e.g., `"The overview chart still lags on 1-year range"`), and click the new row to show **Recalled Historical Hindsight Memories** linked during analysis.
6. Return to **Dashboard** and click **2. Ship Fix & Load April (45)**.
   - Logs Decision `DEC-001` (April 1 query optimization), retains it in Hindsight, and ingests 45 April post-update records.
7. Open **Impact Analysis**, select `DEC-001`, and click **Run Impact Analysis**.
   - Show the Before vs. After bar chart, Verdict badge, Hindsight Reflect longitudinal comparison, and the explicit **Correlation vs. Causation** guardrail.
8. Open **Memory Explorer** to show judges live Hindsight bank facts (`alist_memories`), the interactive Recall/Reflect sandbox, and the complete `retain` / `recall` / `reflect` audit log.

---

## 6. Teammate Responsibilities (Non-Coding Submission Deliverables)

Ready-to-use drafts prepared for teammates in `docs/submission/`:
- Technical Article: [ARTICLE.md](submission/ARTICLE.md)
- LinkedIn Post: [LINKEDIN_POST.md](submission/LINKEDIN_POST.md)
- Reddit Post: [REDDIT_POST.md](submission/REDDIT_POST.md)
- Demo Video Script (use OBS Studio): [DEMO_VIDEO_SCRIPT.md](submission/DEMO_VIDEO_SCRIPT.md)
- Hindsight Technical Explanation: [HINDSIGHT_EXPLANATION.md](submission/HINDSIGHT_EXPLANATION.md)
- Final Submission Checklist & Google Forms: [FINAL_SUBMISSION_CHECKLIST.md](submission/FINAL_SUBMISSION_CHECKLIST.md)
