import json
import logging
from collections import Counter
from typing import Any, Dict, List, Optional

from ..database import (
    get_connection,
    parse_json_field,
    row_to_decision_dict,
    row_to_feedback_dict,
    utc_now_iso,
)
from .hindsight_service import HindsightService, HindsightUnavailableError

logger = logging.getLogger("echomind.impact")

STATUS_MAP = {
    "planned": "Proposed",
    "in_progress": "In Progress",
    "shipped": "Completed",
    "verified": "Completed",
    "inconclusive": "In Progress",
}


def _normalize_decision_status(raw: str) -> str:
    return STATUS_MAP.get(raw, raw)


def _next_decision_id(conn) -> str:
    row = conn.execute("SELECT COUNT(*) AS c FROM decisions").fetchone()
    seq = int(row["c"]) + 1
    while True:
        candidate = f"DEC-{seq:03d}"
        exists = conn.execute(
            "SELECT 1 FROM decisions WHERE id = ?", (candidate,)
        ).fetchone()
        if not exists:
            return candidate
        seq += 1


def _compute_period_metrics(records: List[Dict[str, Any]], product_area: str) -> Dict[str, Any]:
    total = len(records)
    area_records = [
        r for r in records if (r.get("product_area") or "").lower() == product_area.lower()
    ]
    area_total = len(area_records)

    def _counts(items: List[Dict[str, Any]]) -> Dict[str, Any]:
        n = len(items)
        neg = sum(1 for x in items if x.get("sentiment") == "negative")
        pos = sum(1 for x in items if x.get("sentiment") == "positive")
        neu = sum(1 for x in items if x.get("sentiment") == "neutral")
        complaints = sum(1 for x in items if x.get("feedback_type") == "Complaint" or x.get("sentiment") == "negative")
        high_crit = sum(
            1 for x in items if (x.get("severity") or x.get("priority")) in {"critical", "high"}
        )
        ratings = [x["rating"] for x in items if x["rating"] is not None]
        avg_rating = round(sum(ratings) / len(ratings), 2) if ratings else None
        top_themes = [
            t
            for t, _ in Counter(
                x.get("topic") for x in items if x.get("topic")
            ).most_common(4)
        ]
        return {
            "count": n,
            "negative_count": neg,
            "positive_count": pos,
            "neutral_count": neu,
            "complaint_count": complaints,
            "negative_pct": round((neg / n) * 100, 1) if n else 0.0,
            "positive_pct": round((pos / n) * 100, 1) if n else 0.0,
            "neutral_pct": round((neu / n) * 100, 1) if n else 0.0,
            "high_priority_count": high_crit,
            "avg_rating": avg_rating,
            "top_themes": top_themes,
        }

    return {
        "overall": _counts(records),
        "target_area": _counts(area_records),
        "target_area_share_pct": round((area_total / total) * 100, 1) if total else 0.0,
    }


class ImpactService:
    def __init__(self) -> None:
        self.hindsight = HindsightService()

    def list_decisions(
        self,
        company_name: Optional[str] = None,
        product_name: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        clauses = []
        params: List[Any] = []
        if company_name and company_name != "all":
            clauses.append("company_name = ?")
            params.append(company_name)
        if product_name and product_name != "all":
            clauses.append("product_name = ?")
            params.append(product_name)
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        with get_connection() as conn:
            rows = conn.execute(
                f"SELECT * FROM decisions {where} ORDER BY decision_date DESC, created_at DESC",
                params,
            ).fetchall()
        return [row_to_decision_dict(r) for r in rows]

    def get_decision(self, decision_id: str) -> Optional[Dict[str, Any]]:
        with get_connection() as conn:
            row = conn.execute(
                "SELECT * FROM decisions WHERE id = ?", (decision_id,)
            ).fetchone()
        return row_to_decision_dict(row) if row else None

    async def create_decision(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        now = utc_now_iso()
        status = _normalize_decision_status(payload.get("status") or "Proposed")
        with get_connection() as conn:
            dec_id = (payload.get("id") or "").strip() or _next_decision_id(conn)
            conn.execute(
                """
                INSERT INTO decisions (
                    id, company_name, product_name, recommendation_id, title, decision_date,
                    related_feedback_ids_json, problem_addressed, product_area, action_taken,
                    expected_outcome, actual_outcome, implementation_notes,
                    unresolved_requirements_json, status, memory_status, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
                """,
                (
                    dec_id,
                    payload.get("company_name") or "CloudDesk Corp",
                    payload.get("product_name") or "CloudDesk Analytics",
                    payload.get("recommendation_id"),
                    payload["title"],
                    payload["decision_date"],
                    json.dumps(payload.get("related_feedback_ids") or []),
                    payload["problem_addressed"],
                    payload["product_area"],
                    payload["action_taken"],
                    payload["expected_outcome"],
                    payload.get("actual_outcome") or "",
                    payload.get("implementation_notes") or "",
                    json.dumps(payload.get("unresolved_requirements") or []),
                    status,
                    now,
                    now,
                ),
            )

        decision = self.get_decision(dec_id)
        assert decision is not None

        try:
            await self.hindsight.retain_decision(decision)
            with get_connection() as conn:
                conn.execute(
                    """
                    UPDATE decisions
                    SET memory_status = 'retained', hindsight_document_id = ?, hindsight_error = NULL
                    WHERE id = ?
                    """,
                    (dec_id, dec_id),
                )
        except HindsightUnavailableError as exc:
            with get_connection() as conn:
                conn.execute(
                    """
                    UPDATE decisions
                    SET memory_status = 'failed', hindsight_error = ?
                    WHERE id = ?
                    """,
                    (str(exc), dec_id),
                )

        return self.get_decision(dec_id) or decision

    async def update_decision(
        self, decision_id: str, updates: Dict[str, Any]
    ) -> Optional[Dict[str, Any]]:
        existing = self.get_decision(decision_id)
        if not existing:
            return None

        fields: List[str] = []
        values: List[Any] = []
        for key in (
            "company_name",
            "product_name",
            "recommendation_id",
            "title",
            "decision_date",
            "problem_addressed",
            "product_area",
            "action_taken",
            "expected_outcome",
            "actual_outcome",
            "implementation_notes",
        ):
            if updates.get(key) is not None:
                fields.append(f"{key} = ?")
                values.append(updates[key])
        if updates.get("status") is not None:
            fields.append("status = ?")
            values.append(_normalize_decision_status(updates["status"]))
        if updates.get("related_feedback_ids") is not None:
            fields.append("related_feedback_ids_json = ?")
            values.append(json.dumps(updates["related_feedback_ids"]))
        if updates.get("unresolved_requirements") is not None:
            fields.append("unresolved_requirements_json = ?")
            values.append(json.dumps(updates["unresolved_requirements"]))

        if not fields:
            return existing

        fields.append("updated_at = ?")
        values.append(utc_now_iso())
        values.append(decision_id)

        with get_connection() as conn:
            conn.execute(
                f"UPDATE decisions SET {', '.join(fields)} WHERE id = ?", values
            )

        updated = self.get_decision(decision_id)
        if updated:
            try:
                await self.hindsight.retain_decision(updated)
                with get_connection() as conn:
                    conn.execute(
                        "UPDATE decisions SET memory_status = 'retained', hindsight_document_id = ?, hindsight_error = NULL WHERE id = ?",
                        (decision_id, decision_id),
                    )
            except HindsightUnavailableError as exc:
                with get_connection() as conn:
                    conn.execute(
                        "UPDATE decisions SET memory_status = 'failed', hindsight_error = ? WHERE id = ?",
                        (str(exc), decision_id),
                    )
        return self.get_decision(decision_id)

    def list_impact_reports(self, decision_id: Optional[str] = None) -> List[Dict[str, Any]]:
        with get_connection() as conn:
            if decision_id:
                rows = conn.execute(
                    "SELECT * FROM impact_reports WHERE decision_id = ? ORDER BY created_at DESC",
                    (decision_id,),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM impact_reports ORDER BY created_at DESC LIMIT 25"
                ).fetchall()
        results = []
        for r in rows:
            d = dict(r)
            d["before_metrics"] = parse_json_field(d.pop("before_metrics_json"), {})
            d["after_metrics"] = parse_json_field(d.pop("after_metrics_json"), {})
            d["recalled_memories"] = parse_json_field(d.pop("recalled_memories_json"), [])
            d["cited_feedback_ids"] = parse_json_field(d.pop("cited_feedback_ids_json"), [])
            results.append(d)
        return results

    async def analyze_decision_impact(self, decision_id: str) -> Dict[str, Any]:
        decision = self.get_decision(decision_id)
        if not decision:
            raise ValueError(f"Decision {decision_id} not found.")

        cutoff = decision["decision_date"][:10]
        area = decision["product_area"]
        company_name = decision.get("company_name") or "CloudDesk Corp"
        product_name = decision.get("product_name") or "CloudDesk Analytics"

        # Strictly scope SQL records to this product (never mix other products' feedback)
        with get_connection() as conn:
            all_rows = conn.execute(
                """
                SELECT * FROM feedback_records
                WHERE company_name = ? AND product_name = ?
                ORDER BY created_at ASC
                """,
                (company_name, product_name),
            ).fetchall()
        all_records = [row_to_feedback_dict(r) for r in all_rows]

        before_records = [r for r in all_records if r["created_at"][:10] < cutoff]
        after_records = [r for r in all_records if r["created_at"][:10] >= cutoff]

        before_metrics = _compute_period_metrics(before_records, area)
        after_metrics = _compute_period_metrics(after_records, area)

        # Step 1: Product-isolated Hindsight Recall of earlier complaints
        recall_query = (
            f"Customer feedback and complaints for {product_name} ({area}): {decision['problem_addressed']}"
        )
        recall_res = await self.hindsight.recall_memories(
            query=recall_query,
            budget="mid",
            product_name=product_name,
            company_name=company_name,
            max_tokens=3000,
            related_feedback_ids=decision.get("related_feedback_ids", []),
        )
        recalled_memories = recall_res.get("memories", [])

        # Step 2: Product-isolated Hindsight Reflect comparing before vs after (or baseline if 0 post records)
        if after_metrics["target_area"]["count"] == 0:
            reflect_query = (
                f"Summarize the pre-decision historical customer feedback for decision {decision_id} "
                f"('{decision['title']}', dated {cutoff}) in '{product_name}' ({area}).\n"
                f"Before {cutoff}: {before_metrics['target_area']['count']} records "
                f"({before_metrics['target_area']['negative_pct']}% negative).\n"
                f"On/After {cutoff}: 0 post-decision records logged yet.\n"
                "Cite top pre-decision feedback IDs as the baseline and state clearly that post-decision evaluation "
                "requires collecting feedback on or after the decision date."
            )
        else:
            reflect_query = (
                f"Evaluate the before-and-after feedback impact of decision {decision_id} "
                f"('{decision['title']}', dated {cutoff}) for product '{product_name}' ({area}).\n"
                f"Before {cutoff}: {before_metrics['target_area']['count']} records, "
                f"{before_metrics['target_area']['negative_pct']}% negative, "
                f"{before_metrics['target_area']['positive_pct']}% positive.\n"
                f"On/After {cutoff}: {after_metrics['target_area']['count']} records, "
                f"{after_metrics['target_area']['negative_pct']}% negative, "
                f"{after_metrics['target_area']['positive_pct']}% positive.\n"
                "Compare pre-decision complaints against post-decision feedback in memory for this product, "
                "cite feedback IDs from both periods, note unresolved items, and distinguish correlation from causation."
            )
        reflect_res = await self.hindsight.reflect_memories(
            query=reflect_query,
            budget="low",
            product_name=product_name,
            company_name=company_name,
        )

        # Step 3: Quantitative verdict & correlation vs causation assessment
        b_area = before_metrics["target_area"]
        a_area = after_metrics["target_area"]
        if b_area["count"] < 3 or a_area["count"] < 3:
            verdict = "insufficient_data"
            confidence = "low"
            causation_note = (
                f"Sample size in {product_name} ({area}) is too small (before={b_area['count']}, "
                f"after={a_area['count']}) to determine improvement. Observed association cannot establish causation."
            )
        else:
            neg_delta = round(a_area["negative_pct"] - b_area["negative_pct"], 1)
            pos_delta = round(a_area["positive_pct"] - b_area["positive_pct"], 1)
            if neg_delta <= -20.0 and pos_delta >= 15.0:
                verdict = "improved"
                confidence = "high" if a_area["count"] >= 8 else "medium"
            elif neg_delta < -5.0:
                verdict = "mixed"
                confidence = "medium"
            elif neg_delta >= 10.0:
                verdict = "worsened"
                confidence = "medium"
            else:
                verdict = "no_change"
                confidence = "medium"

            causation_note = (
                f"Observed association in {product_name} ({area}): negative feedback shifted from "
                f"{b_area['negative_pct']}% ({b_area['negative_count']}/{b_area['count']}) before {cutoff} "
                f"to {a_area['negative_pct']}% ({a_area['negative_count']}/{a_area['count']}) on/after {cutoff} "
                f"(delta {neg_delta:+} percentage points). Correlation vs. Causation: An observed shift in "
                "customer feedback reflects temporal association, not automatic proof of causation—concurrent "
                "changes, customer mix, or reporting volume can influence results without controlled rollout telemetry."
            )

        cited_ids: List[str] = []
        for src in (
            decision.get("related_feedback_ids", [])
            + recall_res.get("source_feedback_ids", [])
            + reflect_res.get("source_feedback_ids", [])
        ):
            if src and src not in cited_ids and src != decision_id:
                cited_ids.append(src)

        now = utc_now_iso()
        with get_connection() as conn:
            cur = conn.execute(
                """
                INSERT INTO impact_reports (
                    decision_id, before_metrics_json, after_metrics_json,
                    recalled_memories_json, hindsight_reflection, verdict,
                    confidence, correlation_vs_causation_note, cited_feedback_ids_json,
                    created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    decision_id,
                    json.dumps(before_metrics),
                    json.dumps(after_metrics),
                    json.dumps(recalled_memories[:12]),
                    reflect_res["text"],
                    verdict,
                    confidence,
                    causation_note,
                    json.dumps(cited_ids),
                    now,
                ),
            )
            report_id = int(cur.lastrowid)

        return {
            "id": report_id,
            "decision": decision,
            "decision_id": decision_id,
            "before_metrics": before_metrics,
            "after_metrics": after_metrics,
            "recalled_memories": recalled_memories[:12],
            "hindsight_reflection": reflect_res["text"],
            "reflection_facts": reflect_res.get("based_on", []),
            "verdict": verdict,
            "confidence": confidence,
            "correlation_vs_causation_note": causation_note,
            "cited_feedback_ids": cited_ids,
            "created_at": now,
        }
