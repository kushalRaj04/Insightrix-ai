# Hackathon Compliance Documentation — Insightrix AI

## 1. Mandatory Technology: Hindsight Integration

Insightrix AI uses **Hindsight** (`hindsight-client==1.3.2`) as its genuine, non-mocked long-term memory engine in `backend/app/services/hindsight_service.py`.

### Actual Retain, Recall, and Reflect Workflow
1. **Bank Setup (`acreate_bank`):** Initializes `clouddesk-feedback-intelligence` with a customer-feedback `retain_mission` and longitudinal `reflect_mission`, enabling observations, BM25 text search, temporal retrieval, graph retrieval, and reranking.
2. **Retain (`aretain` / `aretain_batch`):** Every ingested feedback record (`CD-0001`, `FB-0001`, etc.) and every product decision (`DEC-001`) is retained into Hindsight with its exact `document_id`, ISO 8601 `timestamp`, structured `metadata`, and category/area `tags`.
3. **Recall (`arecall`):** When new feedback arrives, when a user asks Insightrix AI a question, or when running Before-and-After Impact Analysis, Insightrix AI calls `client.arecall(...)` to retrieve relevant historical facts, entities, and source feedback IDs.
4. **Reflect (`areflect`):** In the **Issue Explorer**, **Ask Insightrix AI**, **Impact Analysis**, and **Memory Explorer**, Insightrix AI calls `client.areflect(..., include_facts=True, include_tool_calls=True)` to reason across months of accumulated memories, connect symptoms to shared root causes, and synthesize evidence-cited conclusions.
5. **No Fake Memory:** SQLite only stores structured relational records and audit logs (`memory_operations`). Insightrix AI never substitutes SQLite or local vector search for Hindsight; if Hindsight is disconnected, memory-dependent endpoints fail cleanly with HTTP `503`.

### Hindsight Setup Options
- **Option A — Official Open-Source Hindsight (₹0 Local Docker):**
  ```powershell
  docker run --rm -p 8888:8888 -p 9999:9999 `
    -e HINDSIGHT_API_LLM_PROVIDER=groq `
    -e HINDSIGHT_API_LLM_MODEL=openai/gpt-oss-120b `
    -e HINDSIGHT_API_LLM_GROQ_SERVICE_TIER=on_demand `
    -e HINDSIGHT_API_LLM_API_KEY=<YOUR_GROQ_KEY> `
    -v hindsight_pg0:/home/hindsight/.pg0 `
    ghcr.io/vectorize-io/hindsight:latest
  ```
  Control plane UI: `http://localhost:9999` | API: `http://localhost:8888`.
- **Option B — Hindsight Cloud ($50 Free Hackathon Credits):**
  - Web Console: [https://ui.hindsight.vectorize.io](https://ui.hindsight.vectorize.io)
  - API Base URL: `https://api.hindsight.vectorize.io`
  - **Promo Code Instructions:** Register an account first at `https://ui.hindsight.vectorize.io`, open the **Billing** section, and apply promo code **`MEMHACK1218`** to receive **$50 in credits**. *(Status: NOT yet applied or verified in this session—requires manual user registration.)*
- **Support Resource:** Hindsight Community Slack (accessible via [https://hindsight.vectorize.io/](https://hindsight.vectorize.io/) and [https://hindsight.ai](https://hindsight.ai)).
- **Official Documentation & Repo:**
  - Docs: [https://hindsight.vectorize.io/](https://hindsight.vectorize.io/)
  - GitHub: [https://github.com/vectorize-io/hindsight](https://github.com/vectorize-io/hindsight)

---

## 2. Mandatory Requirement: Band AI Desktop

- **Official Website:** [https://www.band.ai](https://www.band.ai)
- **Verification Status:** **NOT downloaded, installed, or verified** in this automated workspace session. No fabricated integration between Band AI and Insightrix AI runtime code has been added.
- **How Band AI Fits the Hackathon Workflow & Demo:**
  - Band Desktop (formerly *Jam*, available for Windows 64-bit, macOS, and Linux at `band.ai`) is a runtime multi-agent collaboration and supervision workspace for engineering teams managing AI coding agents (e.g., coordinating backend, frontend, and QA agents in Band rooms during development).
  - For hackathon compliance, the participant uses Band AI Desktop alongside their local coding/agent workflow and captures verification/screenshots as required by the organizers.
- **Manual Steps Required by Participant:**
  1. Visit [https://www.band.ai](https://www.band.ai) and download the free Windows 64-bit installer (`jam-windows-x64-setup.exe` or latest installer on the site).
  2. Install Band Desktop and sign in with your participant account (using only the free tier; do not purchase any paid plan).
  3. Open your `echomind-ai` project directory inside a Band room so your hackathon development/agent supervision workflow uses Band Desktop as required.

---

## 3. Accessibility of External Hackathon Google Docs

During development, the automated agent attempted to look up the two Google Docs links provided in the prompt:
- Content Guide: `https://docs.google.com/document/d/1Spy4cclvZtWFI_ynXLcSDGBSVqb_Zjp2M1ffXqWeOXU/edit?usp=sharing`
- Problem Statement: `https://docs.google.com/document/d/1A4ezag02em823ZzYF34DiUVHUNLWI5ztm70QvWidWoQ/edit?usp=sharing`

Neither document was publicly indexed or directly readable by the agent. All deliverables in `docs/submission/` were authored strictly from the requirements stated in your prompt and verified API/code implementations. Please open both Google Docs manually and verify any organizer-specific formatting rules before submitting.
