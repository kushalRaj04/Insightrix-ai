# Technology Stack — Complete Breakdown

Every technology listed below was verified directly in `backend/requirements.txt`, `frontend/package.json`, `docker-compose.yml`, `render.yaml`, `backend/app/`, and `frontend/src/`.

---

## 1. Backend & Core Runtime

| Technology | What It Is | Why We Selected It | Where Used | How It Communicates | Alternatives |
|---|---|---|---|---|---|
| **Python 3.12+ / 3.15** | High-level general-purpose language | Strongest ecosystem for FastAPI, Pandas CSV parsing, Hindsight SDK, and Groq SDK | Entire `backend/` (`backend/app/`, `backend/tests/`) | Runs `uvicorn` ASGI event loop, async HTTP clients, and SQLite driver | Node.js/TypeScript, Go (Python won for Pandas + `hindsight-client` parity) |
| **FastAPI** (`>=0.115.0`) | Modern async Python web framework with automatic OpenAPI/Swagger UI | Async I/O (`async/await`) handles concurrent LLM calls + Hindsight HTTP requests cleanly; Pydantic validation built in | `backend/app/main.py` and 8 routers in `backend/app/routers/*.py` | Serves REST/JSON over HTTP (`127.0.0.1:8000`) to React Vite proxy/browser; exposes `/docs` | Flask (sync by default), Django (heavier ORM not needed for raw SQLite analytics) |
| **Uvicorn** (`>=0.32.0`) | Lightning-fast ASGI server | Required production/dev server to run async FastAPI apps | Launch command `uvicorn app.main:app --port 8000` | Listens on TCP port `8000` and dispatches HTTP requests to FastAPI | Hypercorn, Gunicorn + Uvicorn workers (Linux prod) |
| **Pydantic v2 & pydantic-settings** (`>=2.9.0`, `>=2.6.0`) | Schema validation + typed `.env` settings loader | Enforces strict input constraints (`min_length`, `Literal` enums, `ge/le` bounds) and hides `.env` loading cleanly | `backend/app/schemas.py`, `backend/app/config.py` | Validates JSON bodies before router logic runs; parses `.env` into `Settings` singleton (`@lru_cache`) | Marshmallow, dataclasses + `os.getenv` |
| **Pandas** (`>=2.2.3`) | Tabular data manipulation library | Resilient CSV parsing (`utf-8-sig` BOM handling, `NaN` detection, column normalization) | `backend/app/services/feedback_service.py` (`ingest_csv_bytes`) | Reads uploaded `UploadFile` bytes via `io.StringIO` into a `DataFrame` | Python `csv` stdlib (less ergonomic for BOM/missing columns/mixed ratings) |
| **HTTPX** (`>=0.27.2`) | Async/sync HTTP client | Native async HTTP calls to Ollama (`_call_ollama`, `_check_ollama`) and used by tests/scripts | `backend/app/services/groq_service.py` | Sends async `POST /chat/completions` & `GET /api/tags` to Ollama (`11434`) | `aiohttp`, `requests` (blocking) |

---

## 2. Database & Long-Term Agent Memory

| Technology | What It Is | Why We Selected It | Where Used | How It Communicates | Alternatives |
|---|---|---|---|---|---|
| **SQLite (WAL Mode)** | Embedded file-based relational SQL database (`sqlite3` Python stdlib) | Zero cost, zero external DB setup, ACID persistence across restarts, exact deterministic counts & aggregations | `backend/app/database.py` -> `backend/echomind.db` (8 tables + 8 indexes) | Synchronous Python `sqlite3.connect(..., check_same_thread=False)` with `PRAGMA journal_mode=WAL` & `foreign_keys=ON` | PostgreSQL (extra service needed for app DB), DuckDB |
| **Hindsight (`hindsight-client>=0.4.0`, running `v1.3.2`)** | Dedicated AI agent long-term memory system (Retain, Recall, Reflect) | Mandatory hackathon memory engine; extracts atomic facts/observations, builds entity/temporal/BM25/vector graphs (`TEMPR`), and runs multi-step agentic reflection | `backend/app/services/hindsight_service.py` (`Hindsight` async client) | Async REST/JSON over HTTP to Hindsight server (`http://localhost:8888` or Hindsight Cloud) | Mem0, Zep, plain pgvector (do not provide unified Retain + TEMPR Recall + agentic Reflect out of box) |
| **Hindsight Server Docker (`ghcr.io/vectorize-io/hindsight:latest`) + Embedded PostgreSQL (`pg0`)** | Official containerized Hindsight API + Control Plane + internal PostgreSQL with vector/FTS storage (`hindsight_pg0` volume) | Runs completely free (`₹0`) locally while preserving persistent Postgres memories in Docker volume `hindsight_pg0` across container restarts | Container `echomind-hindsight` on ports `8888` (API) & `9999` (Control Plane UI), defined in `docker-compose.yml` | Exposes HTTP API on `8888`; calls Ollama via `http://host.docker.internal:11434/v1` | Hindsight Cloud (`https://ui.hindsight.vectorize.io`) |

*(Note: Notice SQLite is **Insightrix AI's relational store**, while PostgreSQL `pg0` lives **inside Hindsight's container** as Hindsight's own internal memory/vector database—you do not manage Postgres tables directly.)*

---

## 3. LLMs, Inference Engines & Embeddings

| Technology | What It Is | Why We Selected It | Where Used | How It Communicates | Alternatives |
|---|---|---|---|---|---|
| **Groq Cloud API (`groq>=0.13.0`)** | Ultra-fast cloud LLM inference platform | Free tier provides fast cloud inference for JSON feedback classification, AI roadmap refinement, and Ask Insightrix AI synthesis | `backend/app/services/groq_service.py` (`AsyncGroq`) | HTTPS REST (`https://api.groq.com/openai/v1/chat/completions`) using backend `GROQ_API_KEY` | OpenAI / Anthropic (paid), Together AI |
| **`openai/gpt-oss-120b` & `qwen/qwen3.8-27b` (on Groq)** | Primary and fallback cloud models on Groq | `openai/gpt-oss-120b` gives high reasoning quality; `qwen/qwen3.8-27b` acts as automatic secondary Groq model on error/429 | `backend/app/config.py`, `groq_service.py` | Called via `AsyncGroq.chat.completions.create(...)` with `max_tokens >= 1600` (reasoning tokens headroom) | `llama-3.3-70b-versatile` (if available on plan) |
| **Ollama (`v0.40.24`, Local GPU Server)** | Local open-source LLM runner (OpenAI-compatible API on port `11434`) | ₹0 unlimited local tokens—essential because Hindsight `Retain` & `Reflect` exceed Groq's free `8,000 TPM` limit; also serves as automatic Insightrix AI fallback | Host process (`0.0.0.0:11434`) serving Hindsight Docker (`host.docker.internal:11434/v1`) and `groq_service.py` fallback | HTTP JSON `/v1/chat/completions` and `/api/tags`; accelerated on local NVIDIA RTX 3050 GPU (`CUDA0`) | LM Studio, vLLM, llama.cpp |
| **`qwen2.5:1.5b` (and `qwen2.5:3b`)** | Compact Qwen 2.5 open-weight instruction models in Ollama | `qwen2.5:1.5b` (`986 MB`) cut live Reflect/Roadmap/Chat latencies **3x–5x** vs `3b` while fitting comfortably inside 6 GB GPU VRAM at `num_ctx=16384` | Active Hindsight LLM & updated default `ollama_model` in `config.py` / `docker-compose.yml` | Runs inside Ollama runner on CUDA GPU | `qwen2.5:7b` (slower / heavier VRAM), `llama3.2:3b` |
| **Hindsight Internal Embeddings & Cross-Encoder Reranker** | Built-in dense embedding + cross-encoder reranking inside `echomind-hindsight` | Automatically generates semantic vectors and cross-encoder relevance scores during Hindsight `Retain` and `Recall` (`enable_reranking=True`) | Inside `echomind-hindsight` container (observed `[4] Reranking [cross-encoder]` in Hindsight logs) | Internal Python pipeline inside Hindsight container | External OpenAI embeddings (would cost money & violate ₹0 rule) |

---

## 4. Frontend Stack

| Technology | What It Is | Why We Selected It | Where Used | How It Communicates | Alternatives |
|---|---|---|---|---|---|
| **React 18 (`react`, `react-dom` `^18.3.1`)** | Component-based UI library | Rich dashboard interactivity, clean state lifting across 10 views + inspection modal | `frontend/src/App.jsx`, `components/*`, `pages/*` | Native `fetch` wrapper in `frontend/src/api/client.js` | Next.js (unnecessary SSR complexity for local SPA), Vue |
| **JavaScript (JSX)** | Frontend scripting language | Matches team speed without TypeScript build friction | All `frontend/src/**/*.js(x)` files | Compiled by Vite/Rollup | TypeScript |
| **Vite (`^7.3.8`)** | Modern frontend dev server & bundler | Sub-second HMR dev server (`127.0.0.1:5173`) and fast production bundle (`dist/`) + built-in `/api` reverse proxy to `127.0.0.1:8000` | `frontend/vite.config.js` | Proxies `/api/*` in dev (`5173 -> 8000`) to eliminate CORS issues locally | Create React App (deprecated), Webpack |
| **Tailwind CSS (`^3.4.17`)** | Utility-first CSS framework | Rapidly styles responsive SaaS cards, tables, progress steppers, and status badges cleanly | `frontend/tailwind.config.js`, `index.css`, all JSX classes | PostCSS compiles utilities into CSS bundle | MUI, Chakra UI, plain CSS |
| **Recharts (`^2.15.0`)** | React + D3 charting library | Clean declarative React `<BarChart>`, `<PieChart>`, custom tooltips (`ChartTooltip`), responsive containers | `DashboardPage.jsx`, `ProductDashboardPage.jsx`, `ImpactAnalysisPage.jsx` | Consumes exact SQL-aggregated JSON arrays from `/api/analytics/*` and `/api/decisions/*/impact` | Chart.js, ECharts, Victory |
| **Lucide React (`^0.468.0`)** | Crisp vector SVG icon library | Consistent modern iconography across sidebar, KPIs, badges, and progress panels | Imported across all UI components/pages | Bundled inline SVGs via React components | Heroicons, FontAwesome |

---

## 5. Testing, Deployment & What Is NOT Used

- **Testing (`pytest>=8.3.0` + `fastapi.testclient.TestClient`):** Automated backend regression tests in `backend/tests/test_api.py` (7 API/DB/isolation tests) and `backend/tests/test_hindsight_reflect.py` (3 mocked unit tests for batch Reflect fallback, error formatting, UUID mapping, and `ensure_bank` caching). Vite build (`npm.cmd run build`) serves as frontend compile/bundle verification.
- **Deployment Blueprints (Prepared, Not Yet Deployed Publicly):**
  - `backend/Dockerfile` + `render.yaml`: Render free-tier web service blueprint pointing to Hindsight Cloud (`https://api.hindsight.vectorize.io`).
  - `frontend/vercel.json`: SPA rewrite rule for Vercel hosting.
  - *Note:* Render free tier spins down when idle and uses ephemeral disk unless persistent storage is attached; currently the verified runtime is local (`127.0.0.1:5173`, `8000`, `8888`, `11434`).
- **Authentication:** **Not implemented** (no user login, JWT, or RBAC in backend or frontend).
