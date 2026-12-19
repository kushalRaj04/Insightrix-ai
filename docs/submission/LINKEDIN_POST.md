Most customer feedback dashboards are amnesiacs.

They classify a support ticket today, draw a pie chart, and forget everything by next quarter. So when customers complain about "slow dashboards" in January, "report timeouts" in February, and "analytics freezing" in March, teams miss the compounding root cause—and never verify if their fixes actually worked.

For this hackathon, we built **Insightrix AI** — a Customer Feedback Intelligence Agent (*Turn Customer Voices Into Product Intelligence.*) built on a continuous **Feedback-to-Impact Memory Loop** powered by **Hindsight** (`Retain`, `Recall`, `Reflect`) and **Groq** (`openai/gpt-oss-120b`).

What makes Insightrix AI different:
- **Remembers across time:** Every customer ticket, review, survey, and product decision is persisted in Hindsight with timestamps and source IDs (`Retain`).
- **Learns before analyzing:** Incoming feedback triggers `Recall` of historical complaints so the agent connects cross-month, cross-customer patterns.
- **Reasons over history:** `Reflect` links evolving symptoms into root causes and powers **Ask Insightrix AI** with clickable feedback citations.
- **Verifies real-world impact:** Our **Before-and-After Impact Analysis** compares pre-decision complaints against post-decision feedback while explicitly distinguishing correlation from causation.
- **Full transparency:** Judges can inspect live `Retain`, `Recall`, and `Reflect` operations in our dedicated **Memory Explorer**.

Built with FastAPI, SQLite, React, Tailwind CSS, Recharts, Groq, and Hindsight (tested end-to-end on a 175-record synthetic CloudDesk SaaS dataset).

#AI #AIAgents #Hindsight #CustomerIntelligence #SaaS #Hackathon #FastAPI #React
