# Frontend Code & UI Architecture Explanation

The frontend is a React 18 Single-Page Application (SPA) styled with Tailwind CSS, using Recharts for visualizations and Lucide icons.

---

## 1. Core Files & State Architecture

### `frontend/src/api/client.js`
- Centralizes every backend API call inside `export const api = { ... }`.
- `request(path, options)` sets `Content-Type: application/json` automatically (or lets the browser set multipart boundaries when `options.body instanceof FormData` for CSV uploads), parses JSON errors (`data?.detail || HTTP ${res.status}`), and throws structured `Error` objects with `.status`.
- `buildQuery(params)` strips `null`, `undefined`, empty strings, and `'all'` before constructing URL query strings.
- Uses relative `/api/*` paths in dev (`vite.config.js` proxies `/api` to `http://127.0.0.1:8000`) or `VITE_API_BASE_URL` in separate-origin deployments.

### `frontend/src/App.jsx` (Root State Coordinator)
Manages shared cross-page state so switching tabs stays instantaneous and synchronized:
- `activeTab`: Switches cleanly between all 10 views (`dashboard`, `products`, `recommendations`, `feedback`, `issues`, `decisions`, `impact`, `ask`, `memory`, `settings`).
- `status`, `overview`, `demoStatus`, `products`: Loaded together via `Promise.all` inside `refreshGlobal()`.
- `selectedProduct`, `recProductFilter`, `impactDecisionId`: Cross-page navigation context (e.g., clicking a product in **Company Dashboard** jumps straight into that product's **Product Dashboard**; clicking `Before/After Impact` on `DEC-001` opens **Impact Analysis** pre-selected to `DEC-001`).
- **`handleInspectFeedback(id)`:**
  - If `id` starts with `DEC-`, navigates directly to **Impact Analysis** for that decision.
  - Otherwise fetches `GET /api/feedback/{id}`; if SQLite returns `404` (e.g., an older archived memory ID in Hindsight like `CSV-DEMO-001`), seamlessly queries `api.listBankMemories({ searchQuery: id })` and opens `FeedbackDetailModal` in `Hindsight Bank Reference` mode!

---

## 2. Reusable UI Components (`frontend/src/components/`)

| Component | Purpose | Key Behavior |
|---|---|---|
| `Sidebar.jsx` | Persistent navigation & live health | Groups 10 tabs under **Intelligence**, **Workflows**, and **Hindsight & AI**; shows live SQLite feedback & decision badges plus Hindsight/Groq+Ollama/Retained Sync telemetry |
| `AIProgressPanel.jsx` | Engaging wait/loading feedback | Prevents blank screens during page loads or 12–21s AI runs using a live `Elapsed Xs` timer, 4-stage pipeline stepper, and shimmer skeleton cards |
| `MarkdownProse.jsx` | Safe rich text + citation pills | Parses `#/##/###` headings, `**bold**`, inline `` `code` ``, bullet/numbered lists, Markdown tables (`<table>`), and turns `CD-*`, `FB-*`, `DEC-*`, `CSV-*` IDs into clickable inspection buttons |
| `FeedbackDetailModal.jsx` | Full feedback & memory inspector | Shows original quote, all 12 classification attributes, recalled same-product Hindsight memories, and **Re-Analyze & Retain in Hindsight** trigger (or archived Hindsight badge when `_memoryOnly`) |
| `ChartTooltip.jsx` | Unified Recharts tooltip | Styled floating card displaying series colors and exact values |
| `DemoWalkthroughBanner.jsx` | Signature CloudDesk demo controls | 1-click **Load Q1 Pre-Update (130)**, **Ship Fix & Load April (45)**, **Run Impact Analysis**, and **Reset** |
| `StatusBadge.jsx` | Color-coded semantic badges | Consistent badges for sentiment, severity/priority, and Hindsight memory status |

---

## 3. How the 10 Pages Work (`frontend/src/pages/`)

1. **`DashboardPage.jsx`:** Multi-filter bar (Product, Sentiment, Source, Dates, Category), 5 KPI cards with sentiment ratio progress bars, stacked monthly `BarChart`, centered `% Positive` Sentiment Donut, horizontal Product breakdown chart with product drill-down pills, Emerging Themes + Cross-Product Issues, 3-column Complaints/Features/Requirements, Top AI Recommendations preview, and Most Severe Problems table.
2. **`ProductDashboardPage.jsx`:** Horizontal product switcher pills (`CloudDesk Analytics 68`, `Helpdesk 40`, `Billing 31`, `Mobile 25`, `Unassigned 11`), **Run Hindsight Product Reflect** button with `<MarkdownProse />`, product KPIs, monthly stacked bars + donut, **Product Strengths / Weaknesses / Areas & Source Channels**, product recommendations, tracked decisions, and unresolved issues table.
3. **`RecommendationsPage.jsx`:** Filters by product and kind (`Existing Feature Fixes` vs `New Feature Proposals`), **Generate AI Roadmap** trigger, Cross-Product Improvement Opportunities summary, clean cards with expandable Hindsight evidence, status dropdown (`PATCH /status`), and **Approve as Decision** (`POST /promote`).
4. **`FeedbackPage.jsx`:** Labeled manual feedback submission form, Bulk CSV Upload form with **AI Classification Budget** (`10`, `5`, `25`, `0` rows) & **Sync Pending Records to Hindsight**, multi-facet filter bar (`Search`, `Product`, `Type`, `Sentiment`, `Memory Status`), 25-row paginated table, and delete action.
5. **`IssueExplorerPage.jsx`:** Product filter, clustered complaint cards with formatted month spans (`2026-01 – 2026-03`), collapsible chronological timelines (`Show all N`), and per-cluster **Hindsight Reflect** synthesis.
6. **`DecisionsPage.jsx`:** Labeled **Record Product Improvement Decision** form + decision history cards with status updates, inline **Edit Outcome / Notes** editor (`PATCH /api/decisions/{id}`), linked feedback chips, and **Before/After Impact** jump button.
7. **`ImpactAnalysisPage.jsx`:** Decision selector, multi-product decision coverage bar (showing which products lack decisions + shortcuts to Roadmap/Decision Tracker), `Before` vs `After` metric cards (`No data` state when `n=0`), stacked comparison bar chart, Correlation vs Causation assessment box, formatted Hindsight Reflect longitudinal comparison, and recalled historical memories.
8. **`AskEchoMindPage.jsx`:** Company-Wide or Product scope selector, Reflect depth selector (`low`/`mid`/`high`), quick question chips, persistent chat history, `<MarkdownProse />` rendering with tables & clickable citations, expandable recalled Hindsight memories, and draft restoration on failure.
9. **`MemoryExplorerPage.jsx`:** Retain/Recall/Reflect/Core Reliability KPI cards, live Recall & Reflect interactive sandbox, paginated Hindsight Bank Memories (`20` per page) parsed into structured Quote/Problem/Root Cause cards with `SQLite-linked only` filter, and Memory Operations Audit Trail.
10. **`SettingsPage.jsx`:** Dark diagnostic hero header with `All Core Services Operational` badge, Swagger & Hindsight UI links, **Re-Check Connections** button, 3 infrastructure cards (`Hindsight`, `LLM Inference`, `SQLite + Sync Progress`), 4 security/architecture guarantee cards, and interactive **Local ₹0 Docker + Ollama** (with Copy Command) / **Hindsight Cloud & Band AI** setup tabs.
