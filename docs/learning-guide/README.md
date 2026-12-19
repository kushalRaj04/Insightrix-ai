# Insightrix AI — Complete Developer Learning & Architecture Guide

Welcome to the complete technical handbook for **Insightrix AI** (`https://github.com/kushalRaj04/echomind-ai`), verified directly against the live codebase, schemas, tests, and local runtime.

---

## Guide Index

| # | Document | Topics Covered |
|---|---|---|
| 1 | [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | Vision, problem solved, real-world use cases, and honest Implemented vs. Planned feature matrix |
| 2 | [TECHNOLOGY_STACK.md](./TECHNOLOGY_STACK.md) | Every backend, frontend, memory, LLM, Docker, and testing technology with rationale & alternatives |
| 3 | [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) | Verified Mermaid system diagram, data connections, and true code-level execution flows |
| 4 | [END_TO_END_DATA_FLOW.md](./END_TO_END_DATA_FLOW.md) | Step-by-step workflows A–N + complete trace of CloudDesk synthetic record `CD-0120` |
| 5 | [HINDSIGHT_DEEP_DIVE.md](./HINDSIGHT_DEEP_DIVE.md) | AI memory vs SQLite/RAG, Retain/Recall/Reflect, product isolation, token-limit & UUID fixes |
| 6 | [AI_AND_LLM_DEEP_DIVE.md](./AI_AND_LLM_DEEP_DIVE.md) | LLMs, prompts, classification, roadmap refinement, Groq (`8,000 TPM`) vs local Ollama GPU failover |
| 7 | [DATABASE_AND_BACKEND.md](./DATABASE_AND_BACKEND.md) | Complete 8-table SQLite schema, SHA-256 deduplication, routers, services, and async concurrency |
| 8 | [FRONTEND_EXPLANATION.md](./FRONTEND_EXPLANATION.md) | `App.jsx` state, `api/client.js`, shared UI components (`MarkdownProse`, `AIProgressPanel`), all 10 pages |
| 9 | [PERFORMANCE_AND_TESTING.md](./PERFORMANCE_AND_TESTING.md) | Real measured benchmarks (3x–5x speedup), Groq `429` handling, all 10 `pytest` tests, scope limits |
| 10 | [SETUP_AND_TROUBLESHOOTING.md](./SETUP_AND_TROUBLESHOOTING.md) | Complete ₹0 Windows setup guide (Docker, Ollama, FastAPI, Vite, demo) & real error fixes |
| 11 | [HACKATHON_AND_INTERVIEW_PREPARATION.md](./HACKATHON_AND_INTERVIEW_PREPARATION.md) | 30s/1m/3m pitches, 30 judge Q&As, 30 technical interview Q&As, and core differentiator |
| 12 | [COMPLETE_PROJECT_GLOSSARY.md](./COMPLETE_PROJECT_GLOSSARY.md) | A–Z technical & codebase glossary |

---

## Quick Verification Summary (Observed in Workspace)

- **Backend tests:** `10 passed` (`backend/tests/test_api.py` + `backend/tests/test_hindsight_reflect.py`).
- **Frontend build:** Vite production build verified (`npm.cmd run build`, `0` errors).
- **Live verified runtime:** React (`127.0.0.1:5173`) + FastAPI (`127.0.0.1:8000`) + Hindsight Docker `v1.3.2` (`127.0.0.1:8888`) + Ollama `qwen2.5:1.5b` CUDA GPU (`0.0.0.0:11434`) + Groq (`openai/gpt-oss-120b` / `qwen/qwen3.8-27b`).
- **No application code was altered** while generating this documentation suite.
