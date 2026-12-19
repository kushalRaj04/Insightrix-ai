# Hindsight Deep Dive — Long-Term Agent Memory

Hindsight (`hindsight-client` + `ghcr.io/vectorize-io/hindsight:latest` `v1.3.2`) is the core long-term memory engine of Insightrix AI (`backend/app/services/hindsight_service.py`).

---

## 1. What Is AI Memory & Why SQLite Alone Isn't Enough

An LLM has **no persistent memory** between requests—its context window resets on every API call. Storing feedback rows in SQLite solves *storage* and *exact math*, but SQLite fails at **cross-time semantic reasoning**:

- A SQL `LIKE '%slow%'` query misses *"Analytics freezes for 15 seconds"* and *"504 timeout on weekly SLA PDF"*.
- Plain top-K vector RAG retrieves isolated text snippets, but doesn't track **entity links** (same customer/feature), **temporal progression** (Jan -> Feb -> Mar degradation), or **agentic reflection** over prior decisions.

**Hindsight** gives Insightrix AI a persistent **Memory Bank** (`clouddesk-feedback-intelligence`) that converts feedback and decisions into structured **facts, observations, entities, timestamps, and graph links**.

---

## 2. Retain, Recall, and Reflect Explained

| Operation | SDK Method in `hindsight_service.py` | What It Does | Real Example in Insightrix AI |
|---|---|---|---|
| **Retain** | `client.aretain(...)` / `client.aretain_batch(...)` | Stores feedback or product decisions with `document_id`, `timestamp`, `metadata`, `tags`, and extracts atomic facts/observations inside Hindsight `pg0` | Storing `CD-0120` or `DEC-001` with `product_clouddesk_analytics` tag |
| **Recall** | `client.arecall(...)` | Runs Hindsight's multi-retriever **TEMPR** search (Semantic + BM25 + Entity Graph + Temporal filter + Cross-Encoder Reranker) | Fetching prior Analytics issues before classifying new feedback or generating AI Roadmap |
| **Reflect** | `client.areflect(...)` | Runs Hindsight's agentic reasoning loop over retrieved memories, producing synthesized findings + `based_on` facts + feedback IDs | Connecting Q1 dashboard slowdowns (`CD-0120`) to Q2 post-update recovery in **Impact Analysis** |

---

## 3. Memory Bank Initialization (`ensure_bank`)

Defined in `HindsightService.ensure_bank` (`backend/app/services/hindsight_service.py:175-235`):

```python
_INITIALIZED_BANKS: set[tuple[str, str]] = set()

async def ensure_bank(self) -> None:
    bank_key = (self.settings.hindsight_base_url.strip(), self.bank_id)
    if self._bank_initialized or bank_key in _INITIALIZED_BANKS:
        self._bank_initialized = True
        return
```

1. **Why cached at module level (`_INITIALIZED_BANKS`):** FastAPI routers instantiate a fresh `HindsightService()` on every HTTP request. Caching `(base_url, bank_id)` ensures `acreate_bank` and `aupdate_bank_config` run **once per server process** instead of spamming `bank_init` logs on every click.
2. **Configured missions:** `retain_mission` tells Hindsight to extract complaints, feature requests, product name, product area, severity, timestamps, and decisions while preserving feedback IDs; `reflect_mission` tells it to respect product boundaries and distinguish correlation from causation.
3. **Bank tuning (`aupdate_bank_config`):** Sets `retain_extraction_mode="chunks"`, `retain_chunk_size=8000`, `enable_auto_consolidation=False`, `recall_max_tokens=850`, `recall_chunks_max_tokens=550`, and `reflect_source_facts_max_tokens=700`.

---

## 4. Converting Feedback & Decisions Into Memories

`_feedback_item_payload` (`hindsight_service.py:255-305`) formats each SQLite record into a structured, LLM-readable Hindsight memory payload:

- **`document_id`:** Exact feedback ID (`CD-0120`, `FB-0001`, or `DEC-001`) so `update_mode="replace"` updates cleanly without creating duplicates on re-analysis.
- **`timestamp`:** Original feedback date (`created_at`), enabling Hindsight's temporal retrieval across Jan/Feb/Mar/Apr.
- **`content`:** Multi-line structured narrative containing `Quote`, `Classification` (`type`, `sentiment`, `product_area`, `severity`, `topic`), `Customer Problem / Main Point`, `Requested Improvement`, and `Hypothesized Root Cause`.
- **`metadata` & `tags`:** Preserves `product_name`, `company_name`, `feedback_id`, plus tags like `company_clouddesk_corp`, `product_clouddesk_analytics`, `sentiment_negative`, `type_complaint`.

---

## 5. Strict Product Isolation (Zero Cross-Product Leakage)

Insightrix AI enforces **3 layers of product isolation** so CloudDesk Billing complaints never pollute CloudDesk Analytics insights:

1. **Write-time tagging (`_slug_tag`):** `"CloudDesk Analytics"` becomes tag `product_clouddesk_analytics` alongside `metadata["product_name"] = "CloudDesk Analytics"`.
2. **Read-time strict tag filter (`_scope_tags`):** Passing `product_name="CloudDesk Analytics"` builds `tags=['company_clouddesk_corp', 'product_clouddesk_analytics']` with `tags_match="all_strict"`, instructing Hindsight to match *all* listed tags strictly.
3. **Defense-in-depth post-filter (`_matches_product_scope`):** Every returned Recall or Reflect `based_on` item is re-checked in Python against `tags` and `metadata["product_name"]` (`hindsight_service.py:86-97`). Verified in live runs: **`cross_product_leak_facts: 0`** for both CloudDesk Helpdesk and CloudDesk Analytics.

---

## 6. Solving Token Limits, UUID Leaks & Slow Split-Synthesis

During development and live testing on local Ollama (`qwen2.5:3b` -> `qwen2.5:1.5b`), we uncovered and fixed three real Hindsight edge cases:

1. **Context Budget & Token-Limit Errors (`OutputTooLongError`):**
   - *Symptom:* Hindsight's agentic `Reflect` sometimes called `search_observations(max_tokens=5000)` + `recall(max_tokens=1000)` (>20,000 chars), overflowing context (`>= 9,079` tokens) and triggering slow 3-step split synthesis or `LLM output exceeded token limits`.
   - *Fix 1 (Container tuning):* Configured `HINDSIGHT_API_LLM_MODEL=qwen2.5:1.5b`, `HINDSIGHT_API_LLM_OLLAMA_NUM_CTX=16384`, `HINDSIGHT_API_REFLECT_MAX_ITERATIONS=2`, `HINDSIGHT_API_REFLECT_MAX_CONTEXT_TOKENS=12000`, and `HINDSIGHT_API_REFLECT_DEFAULT_OPTIONS={"reflect_search_observations_max_tokens":1000}`.
   - *Fix 2 (Pre-Recall Context Scoping in `reflect_memories`):* Before calling `client.areflect`, `reflect_memories` fetches `8` (`low`) or `12` (`mid`/`high`) tight product-scoped memories via `client.arecall` and injects them as concise `context`.
   - *Fix 3 (Hierarchical Batch Reflect Fallback):* If `client.areflect` still raises `"exceeded token limits"` / `OutputTooLong`, `reflect_memories` falls back to recalling up to 12 product memories, running `client.areflect` on **batches of 4 memories**, and combining those batch summaries with a **final `client.areflect` call**.
2. **Internal Postgres UUID Resolution (`_UUID_RE` -> `_FEEDBACK_ID_RE`):**
   - *Symptom:* Hindsight's small local LLM occasionally echoed internal Postgres fact UUIDs (`e94223cb-04ad-...`) instead of `CD-0144`.
   - *Fix (`_parse_reflect_payload`):* Builds a `uuid_map` from each `based_on` fact's `id` -> `source_feedback_id` (`document_id` / regex match) and rewrites raw UUIDs in `text` back into real clickable feedback IDs!
3. **Timeout Retry Storm Prevention (`_run_with_rate_limit_retry`):**
   - Retries *only* genuine HTTP `429` / rate-limit errors (up to 2 retries), **never** blindly retrying 300s HTTP timeouts, and caps client HTTP timeout at `120s`.

---

## 7. Failure Handling — Never Faking Memory

If Hindsight is stopped or unreachable, `HindsightService` logs `success=False` into SQLite `memory_operations` and raises `HindsightUnavailableError`, which API routes translate into **`HTTP 503 Service Unavailable`**. Verified by automated test `test_hindsight_unavailable_never_fakes_memory` in `backend/tests/test_api.py`: `/api/memory/recall` and `/api/chat/ask` strictly return `503` rather than faking memory via SQLite.
