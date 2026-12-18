import asyncio
import json
import logging
from collections import defaultdict
from typing import Any, Dict, List, Optional

from ..database import (
    get_connection,
    row_to_feedback_dict,
    row_to_recommendation_dict,
    utc_now_iso,
)
from .groq_service import LLMService, LLMServiceError, _extract_json_object
from .hindsight_service import HindsightService, HindsightUnavailableError
from .impact_service import ImpactService

logger = logging.getLogger("echomind.recommendations")

VALID_REC_STATUSES = {
    "Suggested by AI",
    "Under Review",
    "Approved",
    "In Development",
    "Completed",
    "Rejected",
}


def _next_rec_id(conn) -> str:
    row = conn.execute("SELECT COUNT(*) AS c FROM recommendations").fetchone()
    seq = int(row["c"]) + 1
    while True:
        candidate = f"REC-{seq:03d}"
        exists = conn.execute(
            "SELECT 1 FROM recommendations WHERE id = ?", (candidate,)
        ).fetchone()
        if not exists:
            return candidate
        seq += 1


def _score_priority(count: int, crit_count: int, high_count: int, neg_count: int) -> tuple[str, str]:
    score = count * 2 + crit_count * 6 + high_count * 3 + neg_count * 2
    if crit_count >= 2 or score >= 28:
        return "Critical", "critical"
    if high_count >= 2 or score >= 14:
        return "High", "high"
    if score >= 6:
        return "Medium", "medium"
    return "Low", "low"


class RecommendationService:
    def __init__(self) -> None:
        self.hindsight = HindsightService()
        self.llm = LLMService()
        self.impact = ImpactService()

    def list_recommendations(
        self,
        company_name: Optional[str] = None,
        product_name: Optional[str] = None,
        kind: Optional[str] = None,
        status: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        clauses = []
        params: List[Any] = []
        if company_name and company_name != "all":
            clauses.append("company_name = ?")
            params.append(company_name)
        if product_name and product_name != "all":
            clauses.append("product_name = ?")
            params.append(product_name)
        if kind and kind != "all":
            clauses.append("recommendation_kind = ?")
            params.append(kind)
        if status and status != "all":
            clauses.append("status = ?")
            params.append(status)

        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        with get_connection() as conn:
            rows = conn.execute(
                f"""
                SELECT * FROM recommendations
                {where}
                ORDER BY
                    CASE priority
                        WHEN 'Critical' THEN 1
                        WHEN 'High' THEN 2
                        WHEN 'Medium' THEN 3
                        ELSE 4
                    END,
                    supporting_count DESC,
                    updated_at DESC
                """,
                params,
            ).fetchall()
        return [row_to_recommendation_dict(r) for r in rows]

    def compute_cross_product_themes(
        self, company_name: Optional[str] = None, records: Optional[List[Dict[str, Any]]] = None
    ) -> List[Dict[str, Any]]:
        """Aggregate shared complaint/request themes affecting 2+ products."""
        if records is None:
            clauses = ["company_name = ?"] if (company_name and company_name != "all") else []
            params = [company_name] if clauses else []
            where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
            with get_connection() as conn:
                rows = conn.execute(f"SELECT * FROM feedback_records {where}", params).fetchall()
            records = [row_to_feedback_dict(r) for r in rows]

        area_products: Dict[str, Dict[str, int]] = defaultdict(lambda: defaultdict(int))
        for r in records:
            if r.get("sentiment") == "negative" or r.get("feedback_type") in ("Feature Request", "Requirement", "Suggestion"):
                p_name = r.get("product_name") or "Unassigned"
                if r.get("product_area"):
                    area_products[r["product_area"]][p_name] += 1
                cat = r.get("category")
                if cat and cat not in ("Praise", "General"):
                    area_products[f"Category: {cat}"][p_name] += 1
        cross_themes = [
            {
                "theme_area": area,
                "affected_products": dict(prod_counts),
                "total_mentions": sum(prod_counts.values()),
            }
            for area, prod_counts in area_products.items()
            if len(prod_counts) >= 2
        ]
        cross_themes.sort(key=lambda x: x["total_mentions"], reverse=True)
        return cross_themes

    def get_recommendation(self, rec_id: str) -> Optional[Dict[str, Any]]:
        with get_connection() as conn:
            row = conn.execute(
                "SELECT * FROM recommendations WHERE id = ?", (rec_id,)
            ).fetchone()
        return row_to_recommendation_dict(row) if row else None

    def update_status(self, rec_id: str, new_status: str) -> Optional[Dict[str, Any]]:
        if new_status not in VALID_REC_STATUSES:
            raise ValueError(f"Invalid status: {new_status}")
        with get_connection() as conn:
            cur = conn.execute(
                "UPDATE recommendations SET status = ?, updated_at = ? WHERE id = ?",
                (new_status, utc_now_iso(), rec_id),
            )
            if cur.rowcount == 0:
                return None
        return self.get_recommendation(rec_id)

    async def promote_to_decision(
        self,
        rec_id: str,
        decision_date: Optional[str] = None,
        action_taken: Optional[str] = None,
        implementation_notes: str = "",
        status: str = "Approved",
    ) -> Dict[str, Any]:
        rec = self.get_recommendation(rec_id)
        if not rec:
            raise ValueError(f"Recommendation {rec_id} not found.")
        if rec.get("linked_decision_id"):
            existing = self.impact.get_decision(rec["linked_decision_id"])
            if existing:
                return existing

        dec = await self.impact.create_decision(
            {
                "company_name": rec["company_name"],
                "product_name": rec["product_name"],
                "recommendation_id": rec_id,
                "title": rec["title"],
                "decision_date": (decision_date or utc_now_iso()[:10])[:10],
                "related_feedback_ids": rec["supporting_feedback_ids"],
                "problem_addressed": rec["problem_description"],
                "product_area": rec["affected_feature"],
                "action_taken": action_taken or rec["implementation_direction"],
                "expected_outcome": rec["expected_benefit"],
                "implementation_notes": implementation_notes,
                "status": status,
            }
        )
        new_rec_status = "In Development" if status in ("In Progress", "in_progress") else "Approved"
        with get_connection() as conn:
            conn.execute(
                "UPDATE recommendations SET linked_decision_id = ?, status = ?, updated_at = ? WHERE id = ?",
                (dec["id"], new_rec_status, utc_now_iso(), rec_id),
            )
        return dec

    async def generate_recommendations(
        self,
        company_name: str = "CloudDesk Corp",
        product_name: Optional[str] = None,
        use_hindsight: bool = True,
    ) -> Dict[str, Any]:
        """Generate SQLite-counted, Hindsight-grounded improvement recommendations & new feature proposals."""
        clauses = ["company_name = ?"]
        params: List[Any] = [company_name]
        if product_name and product_name != "all":
            clauses.append("product_name = ?")
            params.append(product_name)

        where = f"WHERE {' AND '.join(clauses)}"
        with get_connection() as conn:
            rows = conn.execute(
                f"SELECT * FROM feedback_records {where} ORDER BY created_at ASC",
                params,
            ).fetchall()
            decisions_rows = conn.execute(
                "SELECT * FROM decisions WHERE company_name = ?", (company_name,)
            ).fetchall()

        records = [row_to_feedback_dict(r) for r in rows]
        if not records:
            return {"generated_count": 0, "items": [], "cross_product_themes": []}

        # Group actionable feedback by (product_name, product_area, kind)
        groups: Dict[tuple[str, str, str], List[Dict[str, Any]]] = defaultdict(list)
        for r in records:
            fb_type = (r.get("feedback_type") or "").strip()
            sentiment = (r.get("sentiment") or "").lower()
            is_feature = fb_type in ("Feature Request", "Requirement", "Suggestion") or (
                r.get("category") == "Feature Request"
            )
            is_problem = sentiment == "negative" or fb_type == "Complaint"
            if not is_feature and not is_problem:
                continue
            kind = "new_feature_proposal" if is_feature and sentiment != "negative" else "existing_feature_improvement"
            p_name = r.get("product_name") or "Unassigned"
            area = r.get("product_area") or "Other"
            groups[(p_name, area, kind)].append(r)

        # Retrieve fast product-isolated Hindsight Recall evidence in parallel (~1-2s total).
        product_reflections: Dict[str, str] = {}
        if use_hindsight and groups:
            unique_products = sorted({k[0] for k in groups.keys()})

            def _clean_memory_excerpt(raw_text: str) -> str:
                text = (raw_text or "").strip()
                q_idx = text.find("Quote:")
                if q_idx != -1:
                    after_q = text[q_idx + 6 :].strip()
                    end_q = after_q.find("\nClassification:")
                    if end_q != -1:
                        after_q = after_q[:end_q].strip()
                    text = after_q
                text = " ".join(text.split())
                if len(text) <= 150:
                    return text
                cut = text[:150].rsplit(" ", 1)[0]
                return f"{cut}..."

            async def _fetch_recall(prod: str) -> tuple[str, str]:
                try:
                    rec = await self.hindsight.recall_memories(
                        query=f"Recurring complaints, feature requests, and requirements for {prod}",
                        budget="low",
                        product_name=prod,
                        company_name=company_name,
                        max_tokens=700,
                    )
                    snippets = [
                        f"[{m.get('source_feedback_id') or m.get('document_id')}] {_clean_memory_excerpt(m.get('text') or '')}"
                        for m in (rec.get("memories") or [])[:4]
                        if _clean_memory_excerpt(m.get("text") or "")
                    ]
                    return prod, (" | ".join(snippets) if snippets else "")
                except HindsightUnavailableError:
                    return prod, ""

            recall_pairs = await asyncio.gather(*(_fetch_recall(p) for p in unique_products))
            for prod, text in recall_pairs:
                if text:
                    product_reflections[prod] = text

        generated_items: List[Dict[str, Any]] = []
        now = utc_now_iso()

        # Sort groups by volume & severity, limit top 12 actionable clusters
        sorted_groups = sorted(
            groups.items(),
            key=lambda kv: (
                len(kv[1]),
                sum(1 for x in kv[1] if (x.get("severity") or x.get("priority")) in ("critical", "high")),
            ),
            reverse=True,
        )[:12]

        drafts: List[Dict[str, Any]] = []
        for (p_name, area, kind), items in sorted_groups:
            if len(items) < 2:
                continue
            fb_ids = [x["id"] for x in items]
            quotes = [
                {
                    "id": x["id"],
                    "date": (x.get("created_at") or "")[:10],
                    "customer": x.get("company") or x.get("customer_name"),
                    "text": x["feedback_text"][:220],
                }
                for x in items[:5]
            ]
            crit_c = sum(1 for x in items if (x.get("severity") or x.get("priority")) == "critical")
            high_c = sum(1 for x in items if (x.get("severity") or x.get("priority")) == "high")
            neg_c = sum(1 for x in items if x.get("sentiment") == "negative")
            priority, severity = _score_priority(len(items), crit_c, high_c, neg_c)

            topics = []
            for x in items:
                t = x.get("topic")
                if t and t not in topics:
                    topics.append(t)
            actions = [x.get("suggested_action") for x in items if x.get("suggested_action")]
            req_imps = [
                x.get("requested_improvement")
                for x in items
                if x.get("requested_improvement") and x.get("requested_improvement") != "None explicitly stated"
            ]

            months = sorted({(x.get("created_at") or "")[:7] for x in items if x.get("created_at")})
            historical_ctx = product_reflections.get(p_name) or (
                f"Reported across {len(months)} month(s) ({', '.join(months)}) across {len(items)} stored records."
            )

            prior_decs = [
                dict(d)
                for d in decisions_rows
                if d["product_name"] == p_name and d["product_area"] == area
            ]
            continues_note = ""
            if prior_decs:
                latest_d = prior_decs[-1]
                after_complaints = [
                    x for x in items if (x.get("created_at") or "")[:10] >= latest_d["decision_date"][:10]
                ]
                if after_complaints:
                    continues_note = (
                        f" Note: {len(after_complaints)} supporting record(s) occurred on/after "
                        f"decision {latest_d['id']} ({latest_d['decision_date']})."
                    )

            drafts.append(
                {
                    "p_name": p_name,
                    "area": area,
                    "kind": kind,
                    "items": items,
                    "fb_ids": fb_ids,
                    "quotes": quotes,
                    "crit_c": crit_c,
                    "high_c": high_c,
                    "neg_c": neg_c,
                    "priority": priority,
                    "severity": severity,
                    "continues_note": continues_note,
                    "historical_ctx": historical_ctx,
                    "title": (
                        f"Add {topics[0] if topics else area} capability to {p_name}"
                        if kind == "new_feature_proposal"
                        else f"Improve {area} ({topics[0] if topics else 'Reliability'}) in {p_name}"
                    ),
                    "problem_description": (
                        f"{len(items)} customer feedback records ({neg_c} negative) in {p_name} / {area} "
                        f"highlight {', '.join(topics[:3]) or 'workflow friction'} across {', '.join(months)}."
                        + continues_note
                    ),
                    "what_to_improve": req_imps[0] if req_imps else (actions[0] if actions else f"Address {area} issues"),
                    "implementation_direction": "; ".join(dict.fromkeys(actions[:3])) or "Review technical root causes and ship targeted fix.",
                    "why_necessary": (
                        f"Backed by {len(items)} customer records ({crit_c} critical, {high_c} high severity) "
                        f"spanning {', '.join(months)}."
                    ),
                    "expected_benefit": (
                        f"Addresses recurring customer needs in {p_name} ({area}) and targets reduction in related complaints/requests."
                    ),
                    "confidence": "high" if len(items) >= 8 else ("medium" if len(items) >= 4 else "low"),
                    "limitations": (
                        f"Derived from {len(items)} submitted feedback records; does not represent silent non-reporting users "
                        "or telemetry metrics."
                    ),
                }
            )

        # Single batched LLM refinement call instead of 12 slow sequential calls
        if drafts and self.llm.is_configured():
            try:
                batch_lines = []
                for idx, d in enumerate(drafts):
                    sample = "; ".join(f"[{q['id']}] {q['text'][:120]}" for q in d["quotes"][:2])
                    batch_lines.append(
                        f"{idx}. product={d['p_name']} | area={d['area']} | kind={d['kind']} | "
                        f"count={len(d['items'])} ({d['neg_c']} neg, {d['crit_c']} crit) | samples: {sample}"
                    )
                prompt = (
                    "Refine each product recommendation below into crisp, evidence-strict executive wording. "
                    "Do NOT alter counts. Return ONLY valid JSON: "
                    '{"items": [{"index": 0, "title": "...", "problem_description": "...", '
                    '"what_to_improve": "...", "implementation_direction": "...", "expected_benefit": "..."}]}\n\n'
                    + "\n".join(batch_lines)
                )
                raw, _ = await self.llm._chat_completion(
                    messages=[
                        {
                            "role": "system",
                            "content": "You write evidence-strict product recommendations. Return valid JSON only. Never invent numbers.",
                        },
                        {"role": "user", "content": prompt},
                    ],
                    json_mode=True,
                    temperature=0.1,
                    max_tokens=2200,
                )
                parsed = _extract_json_object(raw)
                for refined in parsed.get("items") or []:
                    idx = refined.get("index")
                    if isinstance(idx, int) and 0 <= idx < len(drafts):
                        d = drafts[idx]
                        d["title"] = str(refined.get("title") or d["title"])[:160]
                        d["problem_description"] = str(refined.get("problem_description") or d["problem_description"])[:600] + d["continues_note"]
                        d["what_to_improve"] = str(refined.get("what_to_improve") or d["what_to_improve"])[:500]
                        d["implementation_direction"] = str(refined.get("implementation_direction") or d["implementation_direction"])[:500]
                        d["expected_benefit"] = str(refined.get("expected_benefit") or d["expected_benefit"])[:400]
            except Exception as exc:
                logger.info("Using SQL-grounded template wording for recommendations: %s", exc)

        for d in drafts:
            p_name = d["p_name"]
            area = d["area"]
            kind = d["kind"]
            items = d["items"]
            fb_ids = d["fb_ids"]
            quotes = d["quotes"]
            title = d["title"]
            problem_desc = d["problem_description"]
            what_to_improve = d["what_to_improve"]
            impl_direction = d["implementation_direction"]
            why_necessary = d["why_necessary"]
            priority = d["priority"]
            severity = d["severity"]
            historical_ctx = d["historical_ctx"]
            expected_benefit = d["expected_benefit"]
            confidence = d["confidence"]
            limitations = d["limitations"]

            with get_connection() as conn:
                existing = conn.execute(
                    """
                    SELECT id, status, linked_decision_id FROM recommendations
                    WHERE company_name = ? AND product_name = ? AND affected_feature = ? AND recommendation_kind = ?
                    """,
                    (company_name, p_name, area, kind),
                ).fetchone()
                if existing:
                    rec_id = existing["id"]
                    conn.execute(
                        """
                        UPDATE recommendations
                        SET title = ?, problem_description = ?, what_to_improve = ?,
                            implementation_direction = ?, why_necessary = ?,
                            priority = ?, severity = ?, customer_impact = ?,
                            supporting_count = ?, supporting_feedback_ids_json = ?,
                            supporting_quotes_json = ?, historical_context = ?,
                            expected_benefit = ?, confidence_level = ?,
                            evidence_limitations = ?, updated_at = ?
                        WHERE id = ?
                        """,
                        (
                            title,
                            problem_desc,
                            what_to_improve,
                            impl_direction,
                            why_necessary,
                            priority,
                            severity,
                            items[0].get("customer_impact") or f"Impacts {p_name} {area} users",
                            len(items),
                            json.dumps(fb_ids),
                            json.dumps(quotes),
                            historical_ctx[:1500],
                            expected_benefit,
                            confidence,
                            limitations,
                            now,
                            rec_id,
                        ),
                    )
                else:
                    rec_id = _next_rec_id(conn)
                    conn.execute(
                        """
                        INSERT INTO recommendations (
                            id, company_name, product_name, affected_feature, recommendation_kind,
                            title, problem_description, what_to_improve, implementation_direction,
                            why_necessary, priority, severity, customer_impact,
                            supporting_count, supporting_feedback_ids_json, supporting_quotes_json,
                            historical_context, expected_benefit, confidence_level,
                            evidence_limitations, source_origin, status, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ai_inferred', 'Suggested by AI', ?, ?)
                        """,
                        (
                            rec_id,
                            company_name,
                            p_name,
                            area,
                            kind,
                            title,
                            problem_desc,
                            what_to_improve,
                            impl_direction,
                            why_necessary,
                            priority,
                            severity,
                            items[0].get("customer_impact") or f"Impacts {p_name} {area} users",
                            len(items),
                            json.dumps(fb_ids),
                            json.dumps(quotes),
                            historical_ctx[:1500],
                            expected_benefit,
                            confidence,
                            limitations,
                            now,
                            now,
                        ),
                    )
            rec_obj = self.get_recommendation(rec_id)
            if rec_obj:
                generated_items.append(rec_obj)

        cross_themes = self.compute_cross_product_themes(company_name=company_name, records=records)

        return {
            "generated_count": len(generated_items),
            "items": generated_items,
            "cross_product_themes": cross_themes,
        }
