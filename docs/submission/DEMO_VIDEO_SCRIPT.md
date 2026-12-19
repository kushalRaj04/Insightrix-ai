# Insightrix AI — Demo Video Script (3–4 Minutes)

**Recording Tool:** OBS Studio (free, open-source)
**Target Screen:** Insightrix AI Dashboard (`http://127.0.0.1:5173` or public Vercel URL)

---

### [0:00 – 0:30] Hook & Problem Statement
- **Visual:** Show Insightrix AI Dashboard header and tagline (*"Turn Customer Voices Into Product Intelligence."*).
- **Voiceover:**
  "Customer feedback tools today listen, tag sentiment, and immediately forget. If a customer says your dashboard is slow in January, reports time out in February, and analytics freezes in March, stateless tools treat those as three unrelated tickets. Worse—when engineering ships a fix, nobody checks whether customer satisfaction actually improved.
  Meet **Insightrix AI**: an AI Customer Feedback Intelligence Agent with persistent long-term memory powered by **Hindsight**."

### [0:30 – 1:15] Phase 1: CloudDesk Pre-Update Ingestion & Hindsight Retain
- **Visual:** Click **"1. Load Q1 Pre-Update (130)"** on the Dashboard banner. Show KPI cards, Sentiment Trend chart, and Product-Area Breakdown updating.
- **Voiceover:**
  "Here we load 130 synthetic Q1 feedback records for our demo SaaS company, CloudDesk—spanning reviews, support tickets, surveys, emails, and social posts. Every record is persisted in SQLite and retained into our Hindsight memory bank with its source ID and timestamp."
- **Visual:** Switch to **Memory Explorer** tab. Show `retain` operations in the audit trail and live Hindsight bank units.

### [1:15 – 1:50] Connecting Cross-Time Symptoms (Issue Explorer & Ask Insightrix)
- **Visual:** Open **Issue Explorer**, point out `Dashboard & Analytics` & `Reporting & Exports` spanning Jan–Mar. Click **Hindsight Reflect**.
- **Voiceover:**
  "When we trigger **Hindsight Reflect** on Dashboard & Analytics, Insightrix AI connects complaints across months and customers—linking January's load delays, February's report timeouts, and March's browser freezes—while citing exact feedback IDs."
- **Visual:** Open **Ask Insightrix AI**, click `"What problems have been repeatedly reported?"` and show the cited feedback pills and recalled Hindsight memories.

### [1:50 – 2:35] Phase 2: Decision Tracker & Post-Update Feedback
- **Visual:** Return to Dashboard (or Decision Tracker), click **"2. Ship Fix & Load April (45)"**. Open **Decision Tracker** to show `DEC-001` (*Optimize Dashboard Query Engine & Virtualized Analytics Grid*, April 1).
- **Voiceover:**
  "Now the CloudDesk team takes action: we log Decision `DEC-001` on April 1 and retain it in Hindsight. Over April, 45 new customer feedback records arrive."

### [2:35 – 3:20] Before-and-After Impact Analysis (The Differentiator)
- **Visual:** Open **Impact Analysis**, select `DEC-001`, click **Run Impact Analysis**. Highlight the Before vs. After bar chart, Verdict badge, Hindsight Reflect synthesis, and Correlation vs. Causation panel.
- **Voiceover:**
  "This is the heart of Insightrix AI. Hindsight Recalls earlier pre-fix complaints and Reflects on April's feedback. We see negative feedback in Dashboard & Analytics drop dramatically, with customers praising sub-2-second loads—while Insightrix AI also surfaces a remaining edge case in 250k-row annual exports and explicitly reminds us that temporal correlation is not strict causal proof."

### [3:20 – 3:45] Closing
- **Visual:** Briefly show **Settings & System Status** (Hindsight + Groq green status).
- **Voiceover:**
  "Insightrix AI turns customer voices into product intelligence—it remembers what customers said, understands why they said it, and checks whether your business actually fixed the problem. Built with Hindsight, Groq, FastAPI, SQLite, and React."
