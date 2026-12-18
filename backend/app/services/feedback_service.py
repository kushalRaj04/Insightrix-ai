import asyncio
import io
import json
import logging
from typing import Any, Dict, List, Optional, Tuple

import pandas as pd

from ..database import (
    compute_content_hash,
    get_connection,
    register_company_and_product,
    row_to_feedback_dict,
    utc_now_iso,
)
from .groq_service import LLMService, LLMServiceError
from .hindsight_service import HindsightService, HindsightUnavailableError

logger = logging.getLogger("echomind.feedback")

VALID_CHANNELS = {
    "review",
    "support_ticket",
    "survey",
    "email",
    "social",
    "feature_request",
    "complaint",
}


def _next_feedback_id(conn) -> str:
    row = conn.execute("SELECT COUNT(*) AS c FROM feedback_records").fetchone()
    seq = int(row["c"]) + 1
    while True:
        candidate = f"FB-{seq:04d}"
        exists = conn.execute(
            "SELECT 1 FROM feedback_records WHERE id = ?", (candidate,)
        ).fetchone()
        if not exists:
            return candidate
        seq += 1


def _normalize_channel(raw: Any) -> str:
    val = str(raw or "support_ticket").strip().lower().replace(" ", "_")
    aliases = {
        "ticket": "support_ticket",
        "support": "support_ticket",
        "support_feedback": "support_ticket",
        "email": "email",
        "mail": "email",
        "review": "review",
        "g2": "review",
        "capterra": "review",
        "survey": "survey",
        "nps": "survey",
        "social": "social",
        "twitter": "social",
        "linkedin": "social",
        "reddit": "social",
        "feature_request": "feature_request",
        "complaint": "complaint",
    }
    mapped = aliases.get(val, val)
    return mapped if mapped in VALID_CHANNELS else "support_ticket"


def _normalize_rating(raw: Any) -> Optional[int]:
    if raw is None or (isinstance(raw, float) and pd.isna(raw)):
        return None
    s = str(raw).strip()
    if not s:
        return None
    try:
        val = int(float(s))
        return val if 1 <= val <= 5 else None
    except ValueError:
        return None


def _normalize_date(raw: Any) -> str:
    if raw is None or (isinstance(raw, float) and pd.isna(raw)) or not str(raw).strip():
        return utc_now_iso()
    text = str(raw).strip()
    if len(text) == 10:
        return f"{text}T12:00:00Z"
    return text


class FeedbackService:
    def __init__(self) -> None:
        self.llm = LLMService()
        self.hindsight = HindsightService()

    def list_companies_and_products(self) -> Dict[str, Any]:
        with get_connection() as conn:
            companies = [
                dict(r)
                for r in conn.execute("SELECT * FROM companies ORDER BY name ASC").fetchall()
            ]
            products = [
                dict(r)
                for r in conn.execute(
                    """
                    SELECT p.id, p.company_name, p.name, p.description, p.is_synthetic,
                           COUNT(f.id) AS feedback_count,
                           SUM(CASE WHEN f.sentiment = 'negative' THEN 1 ELSE 0 END) AS negative_count,
                           SUM(CASE WHEN f.sentiment = 'positive' THEN 1 ELSE 0 END) AS positive_count
                    FROM products p
                    LEFT JOIN feedback_records f
                      ON f.company_name = p.company_name AND f.product_name = p.name
                    GROUP BY p.id, p.company_name, p.name, p.description, p.is_synthetic
                    ORDER BY feedback_count DESC, p.name ASC
                    """
                ).fetchall()
            ]
            # Include any product_name present in feedback_records even if not in products table
            known = {(p["company_name"], p["name"]) for p in products}
            extra_rows = conn.execute(
                """
                SELECT company_name, product_name,
                       COUNT(*) AS feedback_count,
                       SUM(CASE WHEN sentiment = 'negative' THEN 1 ELSE 0 END) AS negative_count,
                       SUM(CASE WHEN sentiment = 'positive' THEN 1 ELSE 0 END) AS positive_count
                FROM feedback_records
                GROUP BY company_name, product_name
                """
            ).fetchall()
            for r in extra_rows:
                if (r["company_name"], r["product_name"]) not in known:
                    products.append(
                        {
                            "id": f"PROD-{r['product_name']}",
                            "company_name": r["company_name"],
                            "name": r["product_name"],
                            "description": "",
                            "is_synthetic": 0,
                            "feedback_count": r["feedback_count"],
                            "negative_count": r["negative_count"],
                            "positive_count": r["positive_count"],
                        }
                    )
        return {"companies": companies, "products": products}

    def list_feedback(
        self,
        company_name: Optional[str] = None,
        product_name: Optional[str] = None,
        sentiment: Optional[str] = None,
        feedback_type: Optional[str] = None,
        category: Optional[str] = None,
        product_area: Optional[str] = None,
        channel: Optional[str] = None,
        priority: Optional[str] = None,
        memory_status: Optional[str] = None,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
        search: Optional[str] = None,
        limit: int = 200,
        offset: int = 0,
    ) -> Dict[str, Any]:
        clauses: List[str] = []
        params: List[Any] = []
        if company_name and company_name != "all":
            clauses.append("company_name = ?")
            params.append(company_name)
        if product_name and product_name != "all":
            clauses.append("product_name = ?")
            params.append(product_name)
        if sentiment and sentiment != "all":
            clauses.append("sentiment = ?")
            params.append(sentiment)
        if feedback_type and feedback_type != "all":
            clauses.append("feedback_type = ?")
            params.append(feedback_type)
        if category and category != "all":
            clauses.append("category = ?")
            params.append(category)
        if product_area and product_area != "all":
            clauses.append("product_area = ?")
            params.append(product_area)
        if channel and channel != "all":
            clauses.append("channel = ?")
            params.append(channel)
        if priority and priority != "all":
            clauses.append("priority = ?")
            params.append(priority)
        if memory_status and memory_status != "all":
            clauses.append("memory_status = ?")
            params.append(memory_status)
        if date_from:
            clauses.append("substr(created_at, 1, 10) >= ?")
            params.append(date_from[:10])
        if date_to:
            clauses.append("substr(created_at, 1, 10) <= ?")
            params.append(date_to[:10])
        if search:
            clauses.append(
                "(LOWER(feedback_text) LIKE ? OR LOWER(id) LIKE ? OR LOWER(customer_name) LIKE ? "
                "OR LOWER(topic) LIKE ? OR LOWER(product_name) LIKE ?)"
            )
            like = f"%{search.strip().lower()}%"
            params.extend([like, like, like, like, like])

        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        with get_connection() as conn:
            total = conn.execute(
                f"SELECT COUNT(*) AS c FROM feedback_records {where}", params
            ).fetchone()["c"]
            rows = conn.execute(
                f"""
                SELECT * FROM feedback_records
                {where}
                ORDER BY created_at DESC, id DESC
                LIMIT ? OFFSET ?
                """,
                [*params, limit, offset],
            ).fetchall()
        return {"items": [row_to_feedback_dict(r) for r in rows], "total": int(total)}

    def get_feedback(self, feedback_id: str) -> Optional[Dict[str, Any]]:
        with get_connection() as conn:
            row = conn.execute(
                "SELECT * FROM feedback_records WHERE id = ?", (feedback_id,)
            ).fetchone()
        return row_to_feedback_dict(row) if row else None

    def delete_feedback(self, feedback_id: str) -> bool:
        with get_connection() as conn:
            cur = conn.execute(
                "DELETE FROM feedback_records WHERE id = ?", (feedback_id,)
            )
            return cur.rowcount > 0

    def insert_feedback_record(self, payload: Dict[str, Any]) -> Tuple[Dict[str, Any], bool]:
        created_at = _normalize_date(payload.get("created_at"))
        channel = _normalize_channel(payload.get("channel"))
        company_name = str(payload.get("company_name") or "CloudDesk Corp").strip() or "CloudDesk Corp"
        product_name = str(payload.get("product_name") or "Unassigned").strip() or "Unassigned"
        customer_name = str(payload.get("customer_name") or "Anonymous").strip() or "Anonymous"
        feedback_text = str(payload.get("feedback_text") or "").strip()
        is_synthetic = bool(payload.get("is_synthetic"))
        if not feedback_text:
            raise ValueError("feedback_text cannot be empty.")

        register_company_and_product(company_name, product_name, is_synthetic=is_synthetic)

        c_hash = compute_content_hash(
            channel, created_at, customer_name, feedback_text, product_name=product_name
        )
        with get_connection() as conn:
            existing_hash = conn.execute(
                "SELECT * FROM feedback_records WHERE content_hash = ?", (c_hash,)
            ).fetchone()
            if existing_hash:
                return row_to_feedback_dict(existing_hash), True

            fb_id = str(payload.get("id") or "").strip()
            if fb_id:
                existing_id = conn.execute(
                    "SELECT * FROM feedback_records WHERE id = ?", (fb_id,)
                ).fetchone()
                if existing_id:
                    return row_to_feedback_dict(existing_id), True
            else:
                fb_id = _next_feedback_id(conn)

            ingested_at = utc_now_iso()
            pre_analyzed = bool(payload.get("sentiment") and payload.get("topic"))
            conn.execute(
                """
                INSERT INTO feedback_records (
                    id, company_name, product_name, customer_name, customer_email, company,
                    channel, rating, feedback_text, created_at, content_hash, is_synthetic,
                    sentiment, feedback_type, topic, category, product_area, main_point,
                    possible_root_cause, severity, priority, customer_impact,
                    requested_improvement, suggested_action,
                    analysis_status, analysis_provider, memory_status, ingested_at, analyzed_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    fb_id,
                    company_name,
                    product_name,
                    customer_name,
                    str(payload.get("customer_email") or "").strip(),
                    str(payload.get("company") or "").strip(),
                    channel,
                    _normalize_rating(payload.get("rating")),
                    feedback_text,
                    created_at,
                    c_hash,
                    1 if is_synthetic else 0,
                    payload.get("sentiment"),
                    payload.get("feedback_type"),
                    payload.get("topic"),
                    payload.get("category"),
                    payload.get("product_area"),
                    payload.get("main_point"),
                    payload.get("possible_root_cause"),
                    payload.get("severity") or payload.get("priority"),
                    payload.get("priority"),
                    payload.get("customer_impact"),
                    payload.get("requested_improvement"),
                    payload.get("suggested_action"),
                    "completed" if pre_analyzed else "pending",
                    payload.get("analysis_provider") if pre_analyzed else None,
                    "pending",
                    ingested_at,
                    ingested_at if pre_analyzed else None,
                ),
            )
            row = conn.execute(
                "SELECT * FROM feedback_records WHERE id = ?", (fb_id,)
            ).fetchone()
            return row_to_feedback_dict(row), False

    async def process_feedback_item(
        self,
        feedback_id: str,
        run_llm: bool = True,
        run_hindsight: bool = True,
    ) -> Dict[str, Any]:
        record = self.get_feedback(feedback_id)
        if not record:
            raise ValueError(f"Feedback {feedback_id} not found.")

        recalled_memories: List[Dict[str, Any]] = []
        product_name = record.get("product_name") or "Unassigned"
        company_name = record.get("company_name") or "CloudDesk Corp"

        # Step 1: Product-scoped Recall from Hindsight before analyzing
        if run_hindsight:
            try:
                recall_res = await self.hindsight.recall_memories(
                    query=record["feedback_text"],
                    budget="mid",
                    product_name=product_name,
                    company_name=company_name,
                    max_tokens=2000,
                    related_feedback_ids=[feedback_id],
                )
                recalled_memories = [
                    m
                    for m in recall_res.get("memories", [])
                    if m.get("source_feedback_id") != feedback_id
                ][:5]
            except HindsightUnavailableError as exc:
                logger.info("Hindsight recall skipped for %s: %s", feedback_id, exc)

        # Step 2: Analyze with Groq / Ollama LLM using recalled product context
        if run_llm:
            try:
                analysis = await self.llm.analyze_feedback(record, recalled_memories)
                with get_connection() as conn:
                    conn.execute(
                        """
                        UPDATE feedback_records
                        SET sentiment = ?, feedback_type = ?, topic = ?, category = ?,
                            product_area = ?, main_point = ?, possible_root_cause = ?,
                            severity = ?, priority = ?, customer_impact = ?,
                            requested_improvement = ?, suggested_action = ?,
                            analysis_status = 'completed', analysis_provider = ?,
                            analysis_error = NULL, recalled_context_json = ?, analyzed_at = ?
                        WHERE id = ?
                        """,
                        (
                            analysis["sentiment"],
                            analysis["feedback_type"],
                            analysis["topic"],
                            analysis["category"],
                            analysis["product_area"],
                            analysis["main_point"],
                            analysis["possible_root_cause"],
                            analysis["severity"],
                            analysis["priority"],
                            analysis["customer_impact"],
                            analysis["requested_improvement"],
                            analysis["suggested_action"],
                            analysis["analysis_provider"],
                            json.dumps(recalled_memories),
                            utc_now_iso(),
                            feedback_id,
                        ),
                    )
            except LLMServiceError as exc:
                with get_connection() as conn:
                    conn.execute(
                        """
                        UPDATE feedback_records
                        SET analysis_status = 'failed', analysis_error = ?,
                            recalled_context_json = ?
                        WHERE id = ?
                        """,
                        (str(exc), json.dumps(recalled_memories), feedback_id),
                    )

        enriched = self.get_feedback(feedback_id) or record

        # Step 3: Retain feedback & insights into Hindsight persistent memory
        if run_hindsight:
            try:
                await self.hindsight.retain_feedback(enriched)
                with get_connection() as conn:
                    conn.execute(
                        """
                        UPDATE feedback_records
                        SET memory_status = 'retained',
                            hindsight_document_id = ?,
                            hindsight_error = NULL
                        WHERE id = ?
                        """,
                        (feedback_id, feedback_id),
                    )
            except HindsightUnavailableError as exc:
                with get_connection() as conn:
                    conn.execute(
                        """
                        UPDATE feedback_records
                        SET memory_status = 'failed', hindsight_error = ?
                        WHERE id = ?
                        """,
                        (str(exc), feedback_id),
                    )

        return self.get_feedback(feedback_id) or enriched

    async def ingest_csv_bytes(
        self,
        raw_bytes: bytes,
        default_company_name: str = "CloudDesk Corp",
        default_product_name: str = "Unassigned",
        run_ai: bool = True,
        retain_memory: bool = True,
        max_ai_rows: int = 25,
    ) -> Dict[str, Any]:
        if not raw_bytes:
            raise ValueError("Uploaded CSV file is empty.")
        try:
            text_stream = io.StringIO(raw_bytes.decode("utf-8-sig"))
            df = pd.read_csv(text_stream)
        except Exception as exc:
            raise ValueError(f"Could not parse CSV file: {exc}") from exc

        if df.empty:
            raise ValueError("CSV contains headers but no feedback rows.")

        df.columns = [str(c).strip().lower().replace(" ", "_") for c in df.columns]
        if "feedback_text" not in df.columns:
            raise ValueError(
                "CSV must contain a 'feedback_text' column. Optional columns: "
                "id, company_name, product_name, customer_name, customer_email, company, channel, rating, created_at."
            )

        inserted_ids: List[str] = []
        duplicate_count = 0
        invalid_rows = 0

        for _, row in df.iterrows():
            text_val = row.get("feedback_text")
            if text_val is None or (isinstance(text_val, float) and pd.isna(text_val)) or len(str(text_val).strip()) < 5:
                invalid_rows += 1
                continue

            rec_payload = {
                "id": None if "id" not in df.columns or pd.isna(row.get("id")) else str(row.get("id")).strip(),
                "company_name": default_company_name if "company_name" not in df.columns or pd.isna(row.get("company_name")) else str(row.get("company_name")).strip(),
                "product_name": default_product_name if "product_name" not in df.columns or pd.isna(row.get("product_name")) else str(row.get("product_name")).strip(),
                "customer_name": None if "customer_name" not in df.columns or pd.isna(row.get("customer_name")) else str(row.get("customer_name")),
                "customer_email": None if "customer_email" not in df.columns or pd.isna(row.get("customer_email")) else str(row.get("customer_email")),
                "company": None if "company" not in df.columns or pd.isna(row.get("company")) else str(row.get("company")),
                "channel": None if "channel" not in df.columns or pd.isna(row.get("channel")) else str(row.get("channel")),
                "rating": None if "rating" not in df.columns else row.get("rating"),
                "feedback_text": str(text_val),
                "created_at": None if "created_at" not in df.columns or pd.isna(row.get("created_at")) else str(row.get("created_at")),
                "is_synthetic": str(row.get("is_synthetic", "")).lower() in {"true", "1", "yes"} if "is_synthetic" in df.columns else False,
            }
            for col in (
                "sentiment",
                "feedback_type",
                "topic",
                "category",
                "product_area",
                "main_point",
                "possible_root_cause",
                "severity",
                "priority",
                "customer_impact",
                "requested_improvement",
                "suggested_action",
                "analysis_provider",
            ):
                if col in df.columns and not pd.isna(row.get(col)):
                    rec_payload[col] = str(row.get(col)).strip()

            inserted, is_dup = self.insert_feedback_record(rec_payload)
            if is_dup:
                duplicate_count += 1
            else:
                inserted_ids.append(inserted["id"])

        processed_count = 0
        retained_count = 0

        # Step 1: Fast concurrent AI classification (skipping per-row Hindsight retain)
        if run_ai and inserted_ids:
            to_analyze = []
            for fb_id in inserted_ids[:max_ai_rows]:
                rec = self.get_feedback(fb_id)
                if rec is not None and rec.get("analysis_status") != "completed":
                    to_analyze.append(fb_id)

            if to_analyze:
                sem = asyncio.Semaphore(3)

                async def _classify_one(fid: str) -> None:
                    async with sem:
                        await self.process_feedback_item(
                            fid, run_llm=True, run_hindsight=False
                        )

                await asyncio.gather(*(_classify_one(fid) for fid in to_analyze))
                processed_count = len(to_analyze)

        # Step 2: Fast batch Hindsight Retain for all inserted rows in chunks of 20
        if retain_memory and inserted_ids:
            records_to_retain = [
                rec
                for fid in inserted_ids
                if (rec := self.get_feedback(fid)) is not None
                and rec.get("memory_status") != "retained"
            ]
            for i in range(0, len(records_to_retain), 20):
                chunk = records_to_retain[i : i + 20]
                chunk_ids = [c["id"] for c in chunk]
                try:
                    await self.hindsight.retain_feedback_batch(chunk)
                    placeholders = ",".join("?" for _ in chunk_ids)
                    with get_connection() as conn:
                        conn.execute(
                            f"""
                            UPDATE feedback_records
                            SET memory_status = 'retained',
                                hindsight_document_id = id,
                                hindsight_error = NULL
                            WHERE id IN ({placeholders})
                            """,
                            chunk_ids,
                        )
                    retained_count += len(chunk)
                except HindsightUnavailableError as exc:
                    placeholders = ",".join("?" for _ in chunk_ids)
                    with get_connection() as conn:
                        conn.execute(
                            f"""
                            UPDATE feedback_records
                            SET memory_status = 'failed',
                                hindsight_error = ?
                            WHERE id IN ({placeholders})
                            """,
                            [str(exc), *chunk_ids],
                        )
                    break

        return {
            "total_rows": int(len(df)),
            "inserted_count": len(inserted_ids),
            "duplicate_count": duplicate_count,
            "invalid_rows": invalid_rows,
            "processed_count": processed_count,
            "retained_count": retained_count,
            "inserted_ids": inserted_ids,
        }

    async def sync_pending(self, limit: int = 30) -> Dict[str, Any]:
        with get_connection() as conn:
            rows = conn.execute(
                """
                SELECT id, analysis_status, memory_status FROM feedback_records
                WHERE analysis_status != 'completed' OR memory_status != 'retained'
                ORDER BY created_at ASC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()

        synced_ai = 0
        synced_hindsight = 0
        errors: List[str] = []

        for r in rows:
            fb_id = r["id"]
            need_llm = r["analysis_status"] != "completed"
            need_hindsight = r["memory_status"] != "retained"
            updated = await self.process_feedback_item(
                fb_id, run_llm=need_llm, run_hindsight=need_hindsight
            )
            if updated.get("analysis_status") == "completed":
                synced_ai += 1
            elif updated.get("analysis_error"):
                errors.append(f"{fb_id} LLM: {updated['analysis_error']}")
            if updated.get("memory_status") == "retained":
                synced_hindsight += 1
            elif updated.get("hindsight_error"):
                errors.append(f"{fb_id} Hindsight: {updated['hindsight_error']}")

        return {
            "attempted": len(rows),
            "analysis_completed": synced_ai,
            "hindsight_retained": synced_hindsight,
            "errors": errors[:10],
        }
