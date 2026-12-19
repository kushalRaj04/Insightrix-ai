# Complete Project Glossary

An A–Z beginner-to-interview reference for every concept, technology, and codebase symbol in Insightrix AI.

- **`all_strict` (`tags_match`):** Hindsight query option requiring a memory to contain *every* tag in the filter list (e.g., both company and product tags), preventing cross-product leaks.
- **`aretain` / `aretain_batch`:** Async Hindsight Python SDK methods used in `hindsight_service.py` to persist single or batched feedback/decision documents into a memory bank.
- **`arecall`:** Async Hindsight SDK method running TEMPR hybrid retrieval (semantic, BM25, graph, temporal, reranker).
- **`areflect`:** Async Hindsight SDK method running agentic synthesis over recalled memories and consolidated observations.
- **`AIProgressPanel.jsx`:** Shared React loading component showing a 4-stage pipeline stepper, elapsed timer, and skeleton placeholders during AI requests.
- **`based_on`:** Field returned by Hindsight `Reflect` listing the underlying memory facts used to generate the synthesis.
- **`content_hash`:** SHA-256 hash stored with a `UNIQUE` index in `feedback_records` to prevent duplicate manual or CSV feedback entries.
- **Correlation vs. Causation:** Key principle enforced in `ImpactService`—a drop in negative feedback after a release date is an observed association (*correlation*), not proof without controlled experiment telemetry (*causation*).
- **Cross-Encoder Reranker:** A precision scoring model inside Hindsight that evaluates `(query, candidate_fact)` pairs together after initial semantic/BM25 retrieval.
- **`DEC-001` / `DEC-002`:** Product Decision IDs in SQLite `decisions` (`DEC-001` = CloudDesk Analytics April 1 performance update; `DEC-002` = promoted Reporting & Exports decision).
- **`ensure_bank()`:** Method in `HindsightService` that creates and configures `clouddesk-feedback-intelligence` once per `(base_url, bank_id)` via `_INITIALIZED_BANKS`.
- **Groq (`AsyncGroq`):** Cloud LLM inference provider used as Insightrix AI's primary engine (`openai/gpt-oss-120b` -> `qwen/qwen3.8-27b`) within its `8,000 TPM` free tier.
- **Hindsight (`v1.3.2`):** Open-source AI agent memory engine running in Docker (`echomind-hindsight`) backed by internal PostgreSQL `pg0` volume `hindsight_pg0`.
- **`HindsightUnavailableError`:** Custom backend exception raised when Hindsight cannot be reached or fails, mapped to `HTTP 503` so memory is never faked.
- **`host.docker.internal`:** Docker special DNS name allowing the Linux Hindsight container to call host Windows Ollama (`0.0.0.0:11434`).
- **`in_sqlite`:** Boolean flag added by `GET /api/memory/bank` indicating whether a Hindsight bank memory matches an active record in current SQLite (`feedback_records` or `decisions`).
- **`insufficient_data`:** Impact Analysis verdict returned when either before or after period has `< 3` target-area records (e.g., `DEC-002` with `0` post-decision rows).
- **LLM Inference:** Generating structured JSON or prose from a trained model via prompts without modifying model weights.
- **`MarkdownProse.jsx`:** Safe React Markdown renderer turning headings, bold text, lists, and pipe tables into styled UI + clickable `CD-*`/`FB-*`/`DEC-*` inspection pills.
- **`memory_operations`:** SQLite audit table logging every `bank_init`, `retain`, `recall`, and `reflect` call with latency, feedback IDs, and success/error status.
- **Ollama (`v0.40.24`):** Local LLM server running `qwen2.5:1.5b` and `qwen2.5:3b` on NVIDIA RTX 3050 CUDA GPU at `₹0` unlimited usage.
- **`OutputTooLongError`:** Hindsight provider error triggered when LLM output exceeds `max_tokens` (`done_reason="length"`), handled via `NUM_CTX=16384`, prompt length caps, and 4-memory batch Reflect fallback.
- **`pg0` (`hindsight_pg0`):** Embedded PostgreSQL storage volume inside `echomind-hindsight` persisting Hindsight facts, embeddings, and graph edges across container restarts.
- **Product Isolation:** Architecture guarantee preventing one product's feedback from mixing into another product's dashboard, Recall, Reflect, or Impact Analysis.
- **Pydantic (`schemas.py`, `config.py`):** Python validation library enforcing strict API request shapes, types, bounds, and `.env` parsing.
- **RAG vs. Agent Memory:** RAG fetches stateless text chunks per query; Agent Memory (`Hindsight`) extracts facts, builds entity/temporal/graph relations, and reasons across time (`Reflect`).
- **`REC-001`..`REC-011`:** Generated Product Improvement Recommendations stored in SQLite `recommendations` (`existing_feature_improvement` or `new_feature_proposal`).
- **`TEMPR`:** Hindsight's combined retrieval pipeline (Temporal + Entity/Graph + BM25 + Semantic + Reranker).
- **`TPM` / `RPM`:** Tokens Per Minute (`8,000`) and Requests Per Minute (`100`) rate-limit headers observed on Groq's free tier.
- **`WAL` (Write-Ahead Logging):** SQLite journal mode (`PRAGMA journal_mode=WAL;`) allowing concurrent reads alongside writes.
