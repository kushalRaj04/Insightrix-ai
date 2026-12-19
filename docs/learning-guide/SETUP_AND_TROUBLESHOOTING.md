# Complete Project Setup & Troubleshooting Guide (Windows, ₹0 Budget)

This guide matches the **exact working environment** verified in `echomind-ai` on Windows PowerShell.

---

## 1. Prerequisites

- **Python 3.12+** (verified with Python 3.15 in `backend/.venv`)
- **Node.js 18+ & npm** (`C:\Program Files\nodejs`)
- **Docker Desktop for Windows** (running Linux containers)
- **Ollama for Windows** (`https://ollama.com` or `winget install Ollama.Ollama`)
- Optional: Free **Groq API Key** (`https://console.groq.com`, no credit card required)

---

## 2. Step-by-Step Installation & Startup

### Step 1: Clone Repository & Configure `.env`
```powershell
git clone https://github.com/kushalRaj04/echomind-ai.git
cd echomind-ai
Copy-Item .env.example .env
```
Edit `.env` and add your free `GROQ_API_KEY=` (leave blank to run 100% offline via local Ollama). **Never commit `.env`.**

### Step 2: Pull Fast Ollama Model & Bind to `0.0.0.0:11434`
Ollama must listen on `0.0.0.0:11434` so Docker Hindsight can reach it via `host.docker.internal`:
```powershell
ollama pull qwen2.5:1.5b
$env:OLLAMA_HOST = "0.0.0.0:11434"
ollama serve
```
*(If port `11434` is already bound because Ollama Tray App is running, verify Docker can reach it or close the tray app before running `ollama serve`.)*

### Step 3: Start Official Open-Source Hindsight Docker Container
Make sure Docker Desktop shows **Engine running**, then start Hindsight with persistent Postgres volume `hindsight_pg0`:
```powershell
docker run -d --name echomind-hindsight `
  --add-host=host.docker.internal:host-gateway `
  -p 8888:8888 -p 9999:9999 `
  -e HINDSIGHT_API_LLM_PROVIDER=ollama `
  -e HINDSIGHT_API_LLM_BASE_URL=http://host.docker.internal:11434/v1 `
  -e HINDSIGHT_API_LLM_MODEL=qwen2.5:1.5b `
  -e HINDSIGHT_API_LLM_OLLAMA_NUM_CTX=16384 `
  -e HINDSIGHT_API_RECALL_MAX_TOKENS=900 `
  -e HINDSIGHT_API_RETAIN_EXTRACTION_MODE=chunks `
  -e HINDSIGHT_API_RETAIN_MAX_COMPLETION_TOKENS=3200 `
  -e HINDSIGHT_API_REFLECT_MAX_COMPLETION_TOKENS=1800 `
  -e HINDSIGHT_API_REFLECT_MAX_ITERATIONS=2 `
  -e HINDSIGHT_API_REFLECT_MAX_CONTEXT_TOKENS=12000 `
  -e HINDSIGHT_API_RETAIN_LLM_TIMEOUT=180.0 `
  -e HINDSIGHT_API_REFLECT_LLM_TIMEOUT=90.0 `
  -e HINDSIGHT_API_RETAIN_LLM_MAX_CONCURRENT=1 `
  -e HINDSIGHT_API_REFLECT_LLM_MAX_CONCURRENT=1 `
  -v hindsight_pg0:/home/hindsight/.pg0 `
  ghcr.io/vectorize-io/hindsight:latest
```
*(Later restarts: simply run `docker start echomind-hindsight`. Control Plane UI: `http://127.0.0.1:9999`, API: `http://127.0.0.1:8888/version`.)*

### Step 4: Install Backend Dependencies & Start FastAPI
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
- Swagger Docs: **http://127.0.0.1:8000/docs**

### Step 5: Install Frontend Dependencies & Start Vite UI
In a new PowerShell window:
```powershell
cd frontend
npm.cmd install
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```
- Insightrix AI App: **http://127.0.0.1:5173/**

---

## 3. Running the Signature CloudDesk Demo & Tests

1. Open **http://127.0.0.1:5173/**.
2. In **Company Dashboard**, click **`1. Load Q1 Pre-Update (130)`** -> retains 130 Q1 multi-product synthetic records into SQLite + Hindsight.
3. Click **AI Roadmap** -> **`Generate AI Roadmap`** -> promote a recommendation or visit **Decision Tracker** -> click **`2. Ship Fix & Load April (45)`** to log `DEC-001` & April feedback.
4. Visit **Impact Analysis** -> run `DEC-001` Before/After evaluation, then ask questions in **Ask Insightrix AI**.
5. **Run automated tests & build check:**
```powershell
cd backend; .\.venv\Scripts\python.exe -m pytest -v
cd ..\frontend; npm.cmd run build
```

---

## 4. Troubleshooting Common Errors (Observed on Windows)

| Error | Cause | Fix |
|---|---|---|
| `npm.ps1 cannot be loaded because running scripts is disabled` | Windows PowerShell ExecutionPolicy blocks `.ps1` shims | Run `npm.cmd` instead of `npm` (`npm.cmd run dev`, `npm.cmd run build`) |
| `bind: Only one usage of each socket address` (`WinError 10048` on `11434` or `8000`) | Service is already running on that port | Don't launch a second copy! Check `/api/health` or `11434/api/tags`, or kill existing process before restarting |
| `npipe:////./pipe/dockerDesktopLinuxEngine: cannot find the file specified` | Docker Desktop is closed | Launch Docker Desktop, wait for `Engine running`, then `docker start echomind-hindsight` |
| `LLM output exceeded token limits` / slow `300s` Reflect | Hindsight using large `3b` model or overflowing context into CPU | Pull `qwen2.5:1.5b`, set `NUM_CTX=16384` & `MAX_ITERATIONS=2`, verify `ollama ps` shows GPU (`CUDA0`) |
| `HTTP 429 rate_limit_exceeded` from Groq | Exceeded Groq free tier `8,000 TPM` | Insightrix AI automatically falls back to `qwen/qwen3.8-27b` and local Ollama; lower CSV `AI Classification Budget` to `5` or `10` |
