# Reddit Post Draft (r/LocalLLaMA, r/FastAPI, r/SideProject, or r/MachineLearning)

**Title:** We built Insightrix AI: a Customer Feedback Intelligence Agent with persistent longitudinal memory (Hindsight + Groq + FastAPI + React)

Hey everyone!

For a hackathon project, we built **Insightrix AI** (*Turn Customer Voices Into Product Intelligence.*)—an open-source Customer Feedback Intelligence Agent designed to solve a problem we kept seeing in B2B SaaS tools: **stateless feedback analysis**.

Most feedback dashboards classify each ticket independently. They can't tell you that "dashboard feels sluggish" in January, "reports take 45s" in February, and "browser tab freezes on 90-day charts" in March are actually an escalating performance regression—nor can they verify whether your April 1st fix actually moved the needle.

### How we built it
- **Long-Term Memory:** [Hindsight](https://hindsight.vectorize.io/) (`hindsight-client`) using its three core verbs:
  - `Retain`: Stores every feedback record and product decision with `document_id`, ISO timestamps, metadata, and tags.
  - `Recall`: Before analyzing new feedback or answering questions, retrieves historical memories via multi-strategy search (semantic + BM25 + entity graph + temporal).
  - `Reflect`: Synthesizes patterns across months and runs before-and-after impact comparisons.
- **LLM Inference:** Groq free tier (`openai/gpt-oss-120b` with `llama-3.1-8b-instant` fallback) + local Ollama fallback (`LLM_PROVIDER=ollama`).
- **Backend:** FastAPI + SQLite + Pandas (strictly separating relational tables from agent memory, with full memory-operation audit logging).
- **Frontend:** React + Vite + Tailwind CSS + Recharts.

### Key Lessons Learned
1. **Separating relational records from agent memory is liberating:** SQLite handles exact counts, CSV deduplication (SHA-256 hashes), and decision metadata, while Hindsight handles temporal + entity reasoning across unstructured text.
2. **Make memory visible:** Adding a dedicated **Memory Explorer** tab (showing every `Retain`, `Recall`, and `Reflect` call, latency, and extracted facts) made debugging and demonstrating the agent 10x clearer.
3. **Never confuse correlation with causation:** Our Before-and-After Impact Analysis explicitly compares pre- and post-decision periods *and* outputs a correlation-vs-causation guardrail when sample sizes or confounding factors apply.

Happy to answer any questions about the Hindsight integration or architecture!
