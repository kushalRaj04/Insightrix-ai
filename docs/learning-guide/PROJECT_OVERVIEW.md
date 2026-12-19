# EchoMind AI — Complete Project Overview

> **Tagline:** *"It doesn't just listen to customers. It remembers what they said, understands why they said it, and checks whether the business actually fixed the problem."*

---

## 1. What EchoMind AI Is

**EchoMind AI** is a full-stack, multi-company, multi-product **Customer Feedback Intelligence Agent**. Instead of treating every review, support ticket, survey, email, or social post as an isolated row in a spreadsheet, EchoMind AI connects **relational metrics in SQLite** with **persistent longitudinal agent memory in Hindsight** (`hindsight-client` + Hindsight server) and **LLM reasoning (Groq + local Ollama)** to close the loop from customer complaints to verified product outcomes.

For demonstration, the repository includes a **synthetic benchmark dataset (`DEMO DATA`)** for a fictional B2B SaaS company called **CloudDesk Corp** spanning **175 feedback records** across **CloudDesk Analytics**, **CloudDesk Helpdesk**, **CloudDesk Billing**, **CloudDesk Mobile**, and **Unassigned** (`data/clouddesk_feedback_pre_update.csv` and `data/clouddesk_feedback_post_update.csv`).

---

## 2. What Problem It Solves & Why Businesses Need It

Most SaaS companies collect customer feedback across disconnected channels (support tickets, G2/app store reviews, NPS surveys, sales emails, social mentions). That creates four costly blind spots:

1. **Amnesia across months:** A slow-loading screen reported in January, a report timeout in February, and a browser freeze in March often look like separate one-off tickets instead of one escalating architectural bottleneck.
2. **Product cross-contamination:** Dumping all feedback into a single generic vector search mixes mobile app complaints into billing or analytics summaries.
3. **LLM math hallucinations:** Standard chatbots guess counts ("around 60% of customers...") instead of querying exact numbers from a database.
4. **No post-launch accountability:** Teams ship fixes without systematically checking whether customer feedback in that exact product area actually shifted afterward—or carefully separating correlation from causal proof.

---

## 3. What Makes EchoMind AI Different

| Dimension | Ordinary Feedback Dashboard | Standard RAG Chatbot | **EchoMind AI** |
|---|---|---|---|
| **Memory** | None (static SQL filters) | Stateless vector chunk lookup | **Hindsight Retain / Recall / Reflect** longitudinal memory bank with temporal, semantic, and entity-graph retrieval |
| **Product Isolation** | Manual filter only | Often mixes all chunks together | Strict `product_<slug>` tag matching (`all_strict`) + metadata post-filtering |
| **Quantitative Accuracy** | SQL counts only | LLM often guesses or rounds poorly | **SQLite computes 100% of counts & percentages**; LLMs only synthesize qualitative interpretation |
| **Decision Loop** | Ends at charts | Ends at Q&A text | Tracks **AI Recommendations -> Approved Product Decisions -> Before-and-After Impact Analysis** |
| **Causation Rigor** | Rarely addressed | Often overclaims | Explicitly enforces **Correlation != Causation** & sample-size (`insufficient_data`) checks |

---

## 4. Real-World Use Cases

- **Product Managers:** Turn scattered reviews and support tickets into an evidence-cited improvement roadmap separating **Existing Feature Fixes** from **New Feature Proposals**, then promote top items into tracked product decisions.
- **Engineering Leads:** Connect recurring symptoms across months in **Root Cause & Issue Explorer** (`Dashboard & Analytics` latency -> timeouts -> UI freezes) and inspect **Before-and-After Impact Analysis** after shipping a fix.
- **Customer Success & Support Ops:** Monitor severe/critical feedback across products, filter by product/source/sentiment/memory status, and ask natural-language questions via **Ask EchoMind AI**.
- **Founders & Executives:** Compare company-wide health (`Company Dashboard`) with isolated product drill-downs (`Product Dashboards`) without fabricated revenue or customer metrics.

---

## 5. Honest Implementation Status Matrix

This matrix reflects what is **actually implemented in source code**, **partially implemented / manual**, or **not implemented**:

| Feature / Area | Status | Reality in Codebase |
|---|---|---|
| **Multi-product SQLite schema & CRUD** | **Implemented** | `backend/app/database.py` (`companies`, `products`, `feedback_records`, `recommendations`, `decisions`, `memory_operations`, `chat_messages`, `impact_reports`) |
| **Manual & CSV feedback ingestion + SHA-256 deduplication** | **Implemented** | `backend/app/routers/feedback.py`, `backend/app/services/feedback_service.py` |
| **AI feedback classification (Groq + Ollama fallback + heuristics)** | **Implemented** | `backend/app/services/groq_service.py`, `backend/app/services/feedback_service.py` |
| **Genuine Hindsight Retain / Recall / Reflect + batch fallback** | **Implemented** | `backend/app/services/hindsight_service.py` (`hindsight-client`, live Docker Hindsight `v1.3.2`) |
| **Company Dashboard & Individual Product Dashboards** | **Implemented** | `backend/app/routers/analytics.py`, `DashboardPage.jsx`, `ProductDashboardPage.jsx` |
| **Root Cause & Cross-Time Issue Explorer** | **Implemented** | `GET /api/analytics/issues`, `POST /api/analytics/issues/reflect`, `IssueExplorerPage.jsx` |
| **AI Product Improvement Roadmap & Decision Promotion** | **Implemented** | `backend/app/services/recommendation_service.py`, `RecommendationsPage.jsx` |
| **Product Decision Tracker (incl. outcome/notes editing)** | **Implemented** | `backend/app/routers/decisions.py`, `DecisionsPage.jsx` |
| **Before-and-After Impact Analysis + Correlation Guardrails** | **Implemented** | `backend/app/services/impact_service.py`, `ImpactAnalysisPage.jsx` |
| **Ask EchoMind AI + Markdown/Table + ID citation links** | **Implemented** | `backend/app/routers/chat.py`, `AskEchoMindPage.jsx`, `MarkdownProse.jsx` |
| **Hindsight Memory Explorer + Audit Trail + Pagination** | **Implemented** | `backend/app/routers/memory.py`, `MemoryExplorerPage.jsx` |
| **Live Engine Health & Setup Reference Page** | **Implemented** | `backend/app/routers/health.py`, `SettingsPage.jsx` |
| **Cloud Deployment Configs (`render.yaml`, `vercel.json`, `Dockerfile`)** | **Config Ready Only** | Deployment blueprints exist in repo; no live public URL has been deployed/verified yet (`₹0` local runtime verified) |
| **User Authentication / Multi-Tenant Login / RBAC** | **Not Implemented** | Single-operator dashboard; no login/JWT/OAuth flow exists |
| **Direct Webhook Connectors (Zendesk/Jira/Slack live sync)** | **Not Implemented** | Ingestion works via manual UI form, API JSON, and CSV upload (`upload-csv`) |
| **Band AI Desktop Runtime Integration** | **Manual Compliance Only** | Documented in `docs/HACKATHON_COMPLIANCE.md`; no Band AI API code exists inside EchoMind |
