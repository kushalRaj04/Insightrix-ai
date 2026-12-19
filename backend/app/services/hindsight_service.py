import asyncio
import logging
import re
import time
from typing import Any, Awaitable, Callable, Dict, List, Optional, TypeVar

from hindsight_client import Hindsight

from ..config import get_settings
from ..database import log_memory_operation

logger = logging.getLogger("echomind.hindsight")
T = TypeVar("T")
_INITIALIZED_BANKS: set[tuple[str, str]] = set()
_FEEDBACK_ID_RE = re.compile(r"\b((?:CD|FB|DEMO|LIVE|PERSIST|CSV|DEC|T)-\d{2,6}|CSV-[A-Z0-9-]+)\b", re.IGNORECASE)
_UUID_RE = re.compile(r"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b", re.IGNORECASE)


async def _run_with_rate_limit_retry(
    coro_factory: Callable[[], Awaitable[T]],
    max_retries: int = 2,
) -> T:
    """Retry only transient rate-limit responses cleanly (never loop on 300s timeouts)."""
    last_exc: Optional[Exception] = None
    for attempt in range(max_retries + 1):
        try:
            return await coro_factory()
        except Exception as exc:
            last_exc = exc
            msg = str(exc)
            is_rate_limit = (
                "429" in msg
                or "rate_limit" in msg.lower()
                or "ProviderRateLimitResetError" in msg
                or "quota exhausted" in msg.lower()
            )
            if not is_rate_limit or attempt >= max_retries:
                raise
            m = re.search(r"try again in\s+(\d+(?:\.\d+)?)s", msg, re.IGNORECASE)
            wait_sec = min(float(m.group(1)) + 2.0, 25.0) if m else min(5.0 * (attempt + 1), 15.0)
            logger.warning(
                "Hindsight rate limit hit (attempt %d/%d); sleeping %.1fs",
                attempt + 1,
                max_retries,
                wait_sec,
            )
            await asyncio.sleep(wait_sec)
    assert last_exc is not None
    raise last_exc


class HindsightUnavailableError(Exception):
    """Raised when Hindsight service cannot be reached or is misconfigured."""


def _slug_tag(value: Optional[str], prefix: str = "") -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "_", (value or "general").lower()).strip("_")
    return f"{prefix}{cleaned}" if prefix else cleaned


def _to_dict(obj: Any) -> Dict[str, Any]:
    if obj is None:
        return {}
    if isinstance(obj, dict):
        return obj
    if hasattr(obj, "to_dict"):
        return obj.to_dict()
    if hasattr(obj, "model_dump"):
        return obj.model_dump(mode="json")
    return {"value": str(obj)}


def _extract_feedback_id(item: Dict[str, Any]) -> Optional[str]:
    doc_id = str(item.get("document_id") or "").strip()
    if doc_id and _FEEDBACK_ID_RE.fullmatch(doc_id):
        return doc_id
    meta = item.get("metadata") or {}
    if isinstance(meta, dict):
        for key in ("feedback_id", "decision_id"):
            val = str(meta.get(key) or "").strip()
            if val and not _UUID_RE.fullmatch(val):
                return val
    text = item.get("text") or ""
    m = _FEEDBACK_ID_RE.search(text)
    if m:
        return m.group(1)
    if doc_id and not _UUID_RE.fullmatch(doc_id):
        return doc_id
    return None


def _matches_product_scope(item: Dict[str, Any], product_name: Optional[str]) -> bool:
    if not product_name or product_name.lower() == "all":
        return True
    target_tag = _slug_tag(product_name, "product_")
    tags = [str(t).lower() for t in (item.get("tags") or [])]
    if tags:
        return target_tag in tags
    meta = item.get("metadata") or {}
    if isinstance(meta, dict) and meta.get("product_name"):
        return str(meta["product_name"]).strip().lower() == product_name.strip().lower()
    return True


class HindsightService:
    def __init__(self) -> None:
        self.settings = get_settings()
        self._bank_initialized = False

    def _build_client(self) -> Hindsight:
        base_url = self.settings.hindsight_base_url.strip()
        api_key = self.settings.hindsight_api_key.strip() or None
        if not base_url:
            raise HindsightUnavailableError("HINDSIGHT_BASE_URL is not configured.")
        if "hindsight.vectorize.io" in base_url and not api_key:
            raise HindsightUnavailableError(
                "HINDSIGHT_API_KEY is required when connecting to Hindsight Cloud."
            )
        return Hindsight(
            base_url=base_url,
            api_key=api_key,
            timeout=min(float(self.settings.hindsight_timeout_seconds), 120.0),
            user_agent="echomind-ai/2.0",
            max_attempts=1,
        )

    @property
    def bank_id(self) -> str:
        return self.settings.hindsight_bank_id

    async def check_connection(self) -> Dict[str, Any]:
        base_url = self.settings.hindsight_base_url.strip()
        is_cloud = "hindsight.vectorize.io" in base_url
        has_key = bool(self.settings.hindsight_api_key.strip())

        if is_cloud and not has_key:
            return {
                "mode": "cloud",
                "base_url": base_url,
                "bank_id": self.bank_id,
                "configured": False,
                "connected": False,
                "api_version": None,
                "features": None,
                "error": "HINDSIGHT_API_KEY is missing for Hindsight Cloud.",
            }

        client: Optional[Hindsight] = None
        try:
            client = self._build_client()
            version = await client.aget_version()
            v_dict = _to_dict(version)
            return {
                "mode": "cloud" if is_cloud else "open_source",
                "base_url": base_url,
                "bank_id": self.bank_id,
                "configured": True,
                "connected": True,
                "api_version": v_dict.get("api_version"),
                "features": v_dict.get("features"),
                "error": None,
            }
        except Exception as exc:
            return {
                "mode": "cloud" if is_cloud else "open_source",
                "base_url": base_url,
                "bank_id": self.bank_id,
                "configured": True,
                "connected": False,
                "api_version": None,
                "features": None,
                "error": str(exc),
            }
        finally:
            if client is not None:
                try:
                    await client.aclose()
                except Exception:
                    pass

    async def ensure_bank(self) -> None:
        bank_key = (self.settings.hindsight_base_url.strip(), self.bank_id)
        if self._bank_initialized or bank_key in _INITIALIZED_BANKS:
            self._bank_initialized = True
            return
        started = time.perf_counter()
        client: Optional[Hindsight] = None
        try:
            client = self._build_client()
            await client.acreate_bank(
                bank_id=self.bank_id,
                name="Insightrix AI Multi-Product Customer Intelligence",
                retain_mission=(
                    "Extract atomic customer feedback facts, recurring complaints, feature requests, "
                    "customer requirements, affected company and product name, product area, severity, "
                    "timestamps, and product decisions while preserving exact feedback IDs."
                ),
                reflect_mission=(
                    "Synthesize longitudinal customer feedback patterns across time while respecting product "
                    "boundaries, connect recurring symptoms to unresolved requirements, cite source feedback IDs, "
                    "and evaluate before-and-after product improvement impacts while distinguishing correlation from causation."
                ),
                enable_observations=True,
                enable_text_search=True,
                enable_temporal_retrieval=True,
                enable_graph_retrieval=True,
                enable_reranking=True,
                retain_extraction_mode=self.settings.hindsight_retain_mode,
                retain_chunk_size=8000,
            )
            try:
                await client.aupdate_bank_config(
                    bank_id=self.bank_id,
                    retain_extraction_mode=self.settings.hindsight_retain_mode,
                    retain_chunk_size=8000,
                    enable_auto_consolidation=False,
                    recall_max_tokens=850,
                    recall_chunks_max_tokens=550,
                    reflect_source_facts_max_tokens=700,
                )
            except Exception:
                pass
            latency = int((time.perf_counter() - started) * 1000)
            self._bank_initialized = True
            _INITIALIZED_BANKS.add(bank_key)
            log_memory_operation(
                operation_type="bank_init",
                bank_id=self.bank_id,
                product_scope="company_wide",
                query_or_summary=f"Initialized memory bank {self.bank_id}",
                request_payload={"bank_id": self.bank_id},
                response_summary={"status": "ready"},
                success=True,
                latency_ms=latency,
            )
        except Exception as exc:
            latency = int((time.perf_counter() - started) * 1000)
            log_memory_operation(
                operation_type="bank_init",
                bank_id=self.bank_id,
                product_scope="company_wide",
                query_or_summary=f"Bank init failed for {self.bank_id}",
                success=False,
                latency_ms=latency,
                error_message=str(exc),
            )
            raise HindsightUnavailableError(f"Failed to initialize Hindsight bank: {exc}") from exc
        finally:
            if client is not None:
                try:
                    await client.aclose()
                except Exception:
                    pass

    def _feedback_item_payload(self, feedback: Dict[str, Any]) -> Dict[str, Any]:
        fb_id = feedback["id"]
        created_at = feedback["created_at"]
        company_name = feedback.get("company_name") or "CloudDesk Corp"
        product_name = feedback.get("product_name") or "Unassigned"
        channel = feedback.get("channel", "support_ticket")
        area = feedback.get("product_area") or "General"
        sentiment = feedback.get("sentiment") or "pending"
        fb_type = feedback.get("feedback_type") or "General Feedback"
        severity = feedback.get("severity") or feedback.get("priority") or "medium"

        content = (
            f"Customer Feedback [{fb_id}] for {company_name} / Product: {product_name} "
            f"on {created_at[:10]} via {channel} from {feedback.get('customer_name', 'Anonymous')} "
            f"({feedback.get('company') or 'Customer'}):\n"
            f"Quote: {feedback['feedback_text']}\n"
            f"Classification: type={fb_type}, sentiment={sentiment}, product_area={area}, "
            f"severity={severity}, topic={feedback.get('topic') or 'N/A'}.\n"
            f"Customer Problem / Main Point: {feedback.get('main_point') or feedback['feedback_text']}\n"
            f"Requested Improvement: {feedback.get('requested_improvement') or 'N/A'}\n"
            f"Hypothesized Root Cause: {feedback.get('possible_root_cause') or 'Unknown'}"
        )
        metadata = {
            "record_type": "customer_feedback",
            "feedback_id": fb_id,
            "company_name": str(company_name),
            "product_name": str(product_name),
            "channel": str(channel),
            "product_area": str(area),
            "sentiment": str(sentiment),
            "feedback_type": str(fb_type),
            "severity": str(severity),
            "created_at": str(created_at),
            "is_synthetic": str(bool(feedback.get("is_synthetic", False))).lower(),
        }
        tags = [
            "feedback",
            _slug_tag(company_name, "company_"),
            _slug_tag(product_name, "product_"),
            _slug_tag(channel, "channel_"),
            _slug_tag(sentiment, "sentiment_"),
            _slug_tag(fb_type, "type_"),
        ]
        return {
            "content": content,
            "timestamp": created_at,
            "context": f"{company_name} {product_name} feedback {fb_id} ({area})",
            "document_id": fb_id,
            "metadata": metadata,
            "tags": tags,
        }

    async def retain_feedback(self, feedback: Dict[str, Any]) -> Dict[str, Any]:
        await self.ensure_bank()
        started = time.perf_counter()
        fb_id = feedback["id"]
        product_name = feedback.get("product_name") or "Unassigned"
        item = self._feedback_item_payload(feedback)

        client: Optional[Hindsight] = None
        try:
            client = self._build_client()
            resp = await _run_with_rate_limit_retry(
                lambda: client.aretain(
                    bank_id=self.bank_id,
                    content=item["content"],
                    timestamp=item["timestamp"],
                    context=item["context"],
                    document_id=fb_id,
                    metadata=item["metadata"],
                    tags=item["tags"],
                    update_mode="replace",
                )
            )
            resp_dict = _to_dict(resp)
            latency = int((time.perf_counter() - started) * 1000)
            log_memory_operation(
                operation_type="retain",
                bank_id=self.bank_id,
                product_scope=product_name,
                query_or_summary=f"Retained {fb_id} [{product_name}] ({item['metadata']['sentiment']})",
                related_feedback_ids=[fb_id],
                request_payload={"document_id": fb_id, "product_name": product_name, "tags": item["tags"]},
                response_summary={
                    "success": resp_dict.get("success", True),
                    "items_count": resp_dict.get("items_count", 1),
                },
                success=True,
                latency_ms=latency,
            )
            return resp_dict
        except Exception as exc:
            latency = int((time.perf_counter() - started) * 1000)
            log_memory_operation(
                operation_type="retain",
                bank_id=self.bank_id,
                product_scope=product_name,
                query_or_summary=f"Retain failed for {fb_id} [{product_name}]",
                related_feedback_ids=[fb_id],
                success=False,
                latency_ms=latency,
                error_message=str(exc),
            )
            raise HindsightUnavailableError(f"Hindsight retain failed: {exc}") from exc
        finally:
            if client is not None:
                try:
                    await client.aclose()
                except Exception:
                    pass

    async def retain_feedback_batch(self, records: List[Dict[str, Any]]) -> Dict[str, Any]:
        if not records:
            return {"success": True, "items_count": 0}
        await self.ensure_bank()
        started = time.perf_counter()
        items: List[Dict[str, Any]] = []
        fb_ids: List[str] = []
        products = set()
        for feedback in records:
            fb_ids.append(feedback["id"])
            products.add(feedback.get("product_name") or "Unassigned")
            items.append(self._feedback_item_payload(feedback))

        scope = next(iter(products)) if len(products) == 1 else "multi_product"
        client: Optional[Hindsight] = None
        try:
            client = self._build_client()
            resp = await _run_with_rate_limit_retry(
                lambda: client.aretain_batch(
                    bank_id=self.bank_id,
                    items=items,
                    document_tags=["echomind", "batch_ingest"],
                )
            )
            resp_dict = _to_dict(resp)
            latency = int((time.perf_counter() - started) * 1000)
            log_memory_operation(
                operation_type="retain",
                bank_id=self.bank_id,
                product_scope=scope,
                query_or_summary=f"Batch retained {len(items)} records ({fb_ids[0]}..{fb_ids[-1]})",
                related_feedback_ids=fb_ids,
                request_payload={"batch_size": len(items), "products": sorted(products)},
                response_summary=resp_dict,
                success=True,
                latency_ms=latency,
            )
            return resp_dict
        except Exception as exc:
            latency = int((time.perf_counter() - started) * 1000)
            log_memory_operation(
                operation_type="retain",
                bank_id=self.bank_id,
                product_scope=scope,
                query_or_summary=f"Batch retain failed for {len(items)} records",
                related_feedback_ids=fb_ids,
                success=False,
                latency_ms=latency,
                error_message=str(exc),
            )
            raise HindsightUnavailableError(f"Hindsight batch retain failed: {exc}") from exc
        finally:
            if client is not None:
                try:
                    await client.aclose()
                except Exception:
                    pass

    async def retain_decision(self, decision: Dict[str, Any]) -> Dict[str, Any]:
        await self.ensure_bank()
        started = time.perf_counter()
        dec_id = decision["id"]
        company_name = decision.get("company_name") or "CloudDesk Corp"
        product_name = decision.get("product_name") or "CloudDesk Analytics"
        area = decision.get("product_area") or "General"
        related_ids = decision.get("related_feedback_ids") or []
        content = (
            f"Product Decision [{dec_id}] for {company_name} / Product: {product_name} "
            f"recorded on {decision['decision_date']} targeting {area}:\n"
            f"Title: {decision['title']}\n"
            f"Problem Addressed: {decision['problem_addressed']}\n"
            f"Action Taken: {decision['action_taken']}\n"
            f"Expected Outcome: {decision['expected_outcome']}\n"
            f"Implementation Notes: {decision.get('implementation_notes') or 'None'}\n"
            f"Status: {decision.get('status', 'Proposed')}\n"
            f"Related Feedback IDs: {', '.join(related_ids) if related_ids else 'None specified'}"
        )
        metadata = {
            "record_type": "product_decision",
            "decision_id": dec_id,
            "company_name": str(company_name),
            "product_name": str(product_name),
            "product_area": str(area),
            "decision_date": str(decision["decision_date"]),
            "status": str(decision.get("status", "Proposed")),
        }
        tags = [
            "decision",
            _slug_tag(company_name, "company_"),
            _slug_tag(product_name, "product_"),
            _slug_tag(area, "area_"),
        ]

        client: Optional[Hindsight] = None
        try:
            client = self._build_client()
            resp = await _run_with_rate_limit_retry(
                lambda: client.aretain(
                    bank_id=self.bank_id,
                    content=content,
                    timestamp=decision["decision_date"],
                    context=f"{company_name} {product_name} product decision {dec_id}",
                    document_id=dec_id,
                    metadata=metadata,
                    tags=tags,
                    update_mode="replace",
                )
            )
            resp_dict = _to_dict(resp)
            latency = int((time.perf_counter() - started) * 1000)
            log_memory_operation(
                operation_type="retain",
                bank_id=self.bank_id,
                product_scope=product_name,
                query_or_summary=f"Retained decision {dec_id} [{product_name}]: {decision['title']}",
                related_feedback_ids=related_ids,
                request_payload={"document_id": dec_id, "product_name": product_name, "tags": tags},
                response_summary=resp_dict,
                success=True,
                latency_ms=latency,
            )
            return resp_dict
        except Exception as exc:
            latency = int((time.perf_counter() - started) * 1000)
            log_memory_operation(
                operation_type="retain",
                bank_id=self.bank_id,
                product_scope=product_name,
                query_or_summary=f"Retain decision failed for {dec_id}",
                related_feedback_ids=related_ids,
                success=False,
                latency_ms=latency,
                error_message=str(exc),
            )
            raise HindsightUnavailableError(f"Hindsight retain decision failed: {exc}") from exc
        finally:
            if client is not None:
                try:
                    await client.aclose()
                except Exception:
                    pass

    def _scope_tags(
        self,
        product_name: Optional[str] = None,
        company_name: Optional[str] = None,
        extra_tags: Optional[List[str]] = None,
    ) -> tuple[Optional[List[str]], str]:
        tags: List[str] = list(extra_tags or [])
        if company_name and company_name.lower() != "all":
            tags.append(_slug_tag(company_name, "company_"))
        if product_name and product_name.lower() != "all":
            tags.append(_slug_tag(product_name, "product_"))
        if not tags:
            return None, "any"
        return tags, "all_strict"

    async def recall_memories(
        self,
        query: str,
        budget: str = "mid",
        product_name: Optional[str] = None,
        company_name: Optional[str] = None,
        tags: Optional[List[str]] = None,
        max_tokens: int = 3000,
        related_feedback_ids: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        await self.ensure_bank()
        started = time.perf_counter()
        scoped_tags, tags_match = self._scope_tags(product_name, company_name, tags)
        scope_label = product_name if (product_name and product_name.lower() != "all") else "company_wide"

        client: Optional[Hindsight] = None
        try:
            client = self._build_client()
            resp = await client.arecall(
                bank_id=self.bank_id,
                query=query,
                budget=budget,
                max_tokens=max_tokens,
                tags=scoped_tags,
                tags_match=tags_match,
                include_entities=True,
                trace=True,
            )
            raw_results = getattr(resp, "results", []) or []
            memories: List[Dict[str, Any]] = []
            source_ids: List[str] = []
            for item in raw_results:
                d = _to_dict(item)
                if not _matches_product_scope(d, product_name):
                    continue
                fb_id = _extract_feedback_id(d)
                d["source_feedback_id"] = fb_id
                if fb_id and fb_id not in source_ids:
                    source_ids.append(fb_id)
                memories.append(d)

            latency = int((time.perf_counter() - started) * 1000)
            log_memory_operation(
                operation_type="recall",
                bank_id=self.bank_id,
                product_scope=scope_label,
                query_or_summary=query[:220],
                related_feedback_ids=source_ids or (related_feedback_ids or []),
                request_payload={"query": query, "budget": budget, "tags": scoped_tags or [], "tags_match": tags_match},
                response_summary={"recalled_count": len(memories), "source_ids": source_ids[:15]},
                success=True,
                latency_ms=latency,
            )
            return {
                "memories": memories,
                "source_feedback_ids": source_ids,
                "product_scope": scope_label,
                "latency_ms": latency,
                "trace": _to_dict(getattr(resp, "trace", None)),
            }
        except Exception as exc:
            latency = int((time.perf_counter() - started) * 1000)
            log_memory_operation(
                operation_type="recall",
                bank_id=self.bank_id,
                product_scope=scope_label,
                query_or_summary=query[:220],
                related_feedback_ids=related_feedback_ids or [],
                success=False,
                latency_ms=latency,
                error_message=str(exc),
            )
            raise HindsightUnavailableError(f"Hindsight recall failed: {exc}") from exc
        finally:
            if client is not None:
                try:
                    await client.aclose()
                except Exception:
                    pass

    async def reflect_memories(
        self,
        query: str,
        budget: str = "low",
        product_name: Optional[str] = None,
        company_name: Optional[str] = None,
        context: Optional[str] = None,
        tags: Optional[List[str]] = None,
        response_schema: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        await self.ensure_bank()
        started = time.perf_counter()
        scoped_tags, tags_match = self._scope_tags(product_name, company_name, tags)
        scope_label = product_name if (product_name and product_name.lower() != "all") else "company_wide"

        scoped_query = (
            f"[STRICT PRODUCT SCOPE: {product_name} only. Do not cite or mix feedback from other products.]\n{query}"
            if (product_name and product_name.lower() != "all")
            else query
        )
        scoped_query += (
            "\nSynthesize concisely (under 200 words) using the verified product memories provided in context, "
            "citing exact feedback IDs (e.g. CD-0001)."
        )

        reflect_kwargs: Dict[str, Any] = {
            "bank_id": self.bank_id,
            "query": scoped_query,
            "budget": budget,
            "context": context,
            "tags": scoped_tags,
            "tags_match": tags_match,
            "response_schema": response_schema,
            "include_facts": True,
            "include_tool_calls": True,
            "max_tokens": 1300 if budget != "high" else 1800,
            "exclude_mental_models": True,
            "reflect_search_observations_max_tokens": 350 if budget == "low" else 650,
            "reflect_search_observations_include_entities": False,
        }

        def _parse_reflect_payload(resp_obj: Any) -> tuple[str, List[Dict[str, Any]], List[str], Any, Any]:
            r_dict = _to_dict(resp_obj)
            raw_based = r_dict.get("based_on")
            if isinstance(raw_based, dict):
                raw_facts = raw_based.get("memories") or []
            elif isinstance(raw_based, list):
                raw_facts = raw_based
            else:
                raw_facts = []
            ids: List[str] = []
            norm_facts: List[Dict[str, Any]] = []
            uuid_map: Dict[str, str] = {}
            for f in raw_facts:
                f_dict = _to_dict(f)
                if not _matches_product_scope(f_dict, product_name):
                    continue
                fb_id = _extract_feedback_id(f_dict)
                f_dict["source_feedback_id"] = fb_id
                raw_uuid = str(f_dict.get("id") or "").strip()
                if raw_uuid and fb_id:
                    uuid_map[raw_uuid.lower()] = fb_id
                if fb_id and fb_id not in ids:
                    ids.append(fb_id)
                norm_facts.append(f_dict)
            raw_text = r_dict.get("text") or ""
            if uuid_map:
                raw_text = _UUID_RE.sub(
                    lambda m: uuid_map.get(m.group(0).lower(), m.group(0)),
                    raw_text,
                )
            for m in _FEEDBACK_ID_RE.findall(raw_text):
                if m not in ids:
                    ids.append(m)
            return (
                raw_text,
                norm_facts,
                ids,
                r_dict.get("structured_output"),
                r_dict.get("trace"),
            )

        client: Optional[Hindsight] = None
        pre_recalled_ids: List[str] = []
        pre_recalled_facts: List[Dict[str, Any]] = []
        try:
            client = self._build_client()
            # Pre-recall tight product-scoped memories so Reflect reasons directly over focused
            # context instead of pulling 22k+ chars of raw observations across iterations.
            if not context and hasattr(client, "arecall"):
                try:
                    pre_limit = 8 if budget == "low" else 12
                    pre_resp = await client.arecall(
                        bank_id=self.bank_id,
                        query=query,
                        budget="low",
                        max_tokens=900 if budget == "low" else 1300,
                        tags=scoped_tags,
                        tags_match=tags_match,
                        include_entities=False,
                    )
                    ctx_lines: List[str] = []
                    for item in (getattr(pre_resp, "results", []) or []):
                        m_dict = _to_dict(item)
                        if not _matches_product_scope(m_dict, product_name):
                            continue
                        fid = _extract_feedback_id(m_dict)
                        m_dict["source_feedback_id"] = fid
                        if fid and fid not in pre_recalled_ids:
                            pre_recalled_ids.append(fid)
                        pre_recalled_facts.append(m_dict)
                        dt = (m_dict.get("occurred_start") or m_dict.get("mentioned_at") or "")[:10]
                        prod = (m_dict.get("metadata") or {}).get("product_name") or scope_label
                        snippet = " ".join((m_dict.get("text") or "").split())[:220]
                        ctx_lines.append(f"- [{fid or 'MEM'} | {dt} | {prod}] {snippet}")
                        if len(ctx_lines) >= pre_limit:
                            break
                    if ctx_lines:
                        reflect_kwargs["context"] = "Verified Hindsight Memories (Pre-Scoped):\n" + "\n".join(ctx_lines)
                except Exception as pre_exc:
                    logger.debug("Pre-recall before reflect skipped: %s", pre_exc)

            try:
                resp = await _run_with_rate_limit_retry(
                    lambda: client.areflect(**reflect_kwargs)
                )
                text, normalized_facts, source_ids, structured_out, trace_out = _parse_reflect_payload(resp)
                if not normalized_facts and pre_recalled_facts:
                    normalized_facts = pre_recalled_facts
                source_ids = list(dict.fromkeys(pre_recalled_ids + source_ids))
            except Exception as first_exc:
                err_msg = str(first_exc).lower()
                is_token_limit = (
                    "exceeded token limits" in err_msg
                    or "outputtoolong" in err_msg
                    or "context budget" in err_msg
                    or "too long" in err_msg
                )
                if not is_token_limit:
                    raise

                # Hierarchical batch fallback: recall top product-scoped memories, reflect in small batches,
                # then combine batch reflections via a final Hindsight Reflect pass.
                logger.warning(
                    "Reflect hit token limit for scope=%s; running batch Hindsight Reflect fallback",
                    scope_label,
                )
                recall_resp = await client.arecall(
                    bank_id=self.bank_id,
                    query=query,
                    budget="low",
                    max_tokens=1200,
                    tags=scoped_tags,
                    tags_match=tags_match,
                    include_entities=False,
                )
                recalled = [
                    _to_dict(item)
                    for item in (getattr(recall_resp, "results", []) or [])
                    if _matches_product_scope(_to_dict(item), product_name)
                ][:12]
                if not recalled:
                    raise first_exc

                batch_summaries: List[str] = []
                collected_ids: List[str] = []
                for idx in range(0, len(recalled), 4):
                    chunk = recalled[idx : idx + 4]
                    lines = []
                    for mem in chunk:
                        fid = _extract_feedback_id(mem) or "FB"
                        if fid not in collected_ids and re.match(r"^(?:CD|FB|DEMO|LIVE)-\d+", fid):
                            collected_ids.append(fid)
                        lines.append(f"- [{fid}] {(mem.get('text') or '')[:220]}")
                    batch_ctx = "Subset of product memories to summarize:\n" + "\n".join(lines)
                    sub_resp = await client.areflect(
                        bank_id=self.bank_id,
                        query=(
                            f"In under 120 words, summarize key complaints, needs, and cited feedback IDs "
                            f"from this batch regarding: {query}"
                        ),
                        budget="low",
                        context=batch_ctx,
                        tags=scoped_tags,
                        tags_match=tags_match,
                        max_tokens=1400,
                        exclude_mental_models=True,
                        reflect_search_observations_max_tokens=400,
                        reflect_search_observations_include_entities=False,
                    )
                    sub_text = (_to_dict(sub_resp).get("text") or "").strip()
                    if sub_text:
                        batch_summaries.append(sub_text)

                if not batch_summaries:
                    raise first_exc

                combined_ctx = "\n\n".join(
                    f"Batch {i + 1} Reflection:\n{s}" for i, s in enumerate(batch_summaries)
                )
                final_resp = await client.areflect(
                    bank_id=self.bank_id,
                    query=(
                        f"Combine the batch reflections in context into one concise (under 250 words) "
                        f"product reflection answering: {query}"
                    ),
                    budget="low",
                    context=combined_ctx,
                    tags=scoped_tags,
                    tags_match=tags_match,
                    max_tokens=1800,
                    exclude_mental_models=True,
                    reflect_search_observations_max_tokens=400,
                    reflect_search_observations_include_entities=False,
                    include_facts=True,
                )
                text, normalized_facts, final_ids, structured_out, trace_out = _parse_reflect_payload(final_resp)
                source_ids = list(dict.fromkeys(collected_ids + final_ids))

            latency = int((time.perf_counter() - started) * 1000)
            log_memory_operation(
                operation_type="reflect",
                bank_id=self.bank_id,
                product_scope=scope_label,
                query_or_summary=query[:220],
                related_feedback_ids=source_ids,
                request_payload={"query": query, "budget": budget, "tags": scoped_tags or [], "tags_match": tags_match},
                response_summary={
                    "facts_count": len(normalized_facts),
                    "source_ids": source_ids[:20],
                    "text_preview": text[:240],
                },
                success=True,
                latency_ms=latency,
            )
            return {
                "text": text,
                "based_on": normalized_facts,
                "source_feedback_ids": source_ids,
                "product_scope": scope_label,
                "structured_output": structured_out,
                "trace": trace_out,
                "latency_ms": latency,
            }
        except Exception as exc:
            latency = int((time.perf_counter() - started) * 1000)
            log_memory_operation(
                operation_type="reflect",
                bank_id=self.bank_id,
                product_scope=scope_label,
                query_or_summary=query[:220],
                success=False,
                latency_ms=latency,
                error_message=str(exc),
            )
            if "exceeded token limits" in str(exc).lower() or "outputtoolong" in str(exc).lower():
                raise HindsightUnavailableError(
                    "Hindsight Product Reflect exceeded the local model's token limit even after batch splitting. "
                    "Please retry with a narrower query or higher context window (HINDSIGHT_API_LLM_OLLAMA_NUM_CTX=12288)."
                ) from exc
            raise HindsightUnavailableError(f"Hindsight reflect failed: {exc}") from exc
        finally:
            if client is not None:
                try:
                    await client.aclose()
                except Exception:
                    pass

    async def list_bank_memories(
        self,
        limit: int = 50,
        offset: int = 0,
        search_query: Optional[str] = None,
        memory_type: Optional[str] = None,
        product_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        await self.ensure_bank()
        tags, tags_match = self._scope_tags(product_name=product_name)
        client: Optional[Hindsight] = None
        try:
            client = self._build_client()
            resp = await client.alist_memories(
                bank_id=self.bank_id,
                limit=limit,
                offset=offset,
                search_query=search_query or None,
                type=memory_type or None,
                tags=tags,
                tags_match=tags_match if tags else None,
            )
            resp_dict = _to_dict(resp)
            items = resp_dict.get("items") or []
            filtered_items = []
            for item in items:
                if not _matches_product_scope(item, product_name):
                    continue
                item["source_feedback_id"] = _extract_feedback_id(item)
                filtered_items.append(item)
            return {
                "items": filtered_items,
                "total": resp_dict.get("total", len(filtered_items)),
                "limit": resp_dict.get("limit", limit),
                "offset": resp_dict.get("offset", offset),
            }
        except Exception as exc:
            raise HindsightUnavailableError(f"Hindsight list_memories failed: {exc}") from exc
        finally:
            if client is not None:
                try:
                    await client.aclose()
                except Exception:
                    pass
