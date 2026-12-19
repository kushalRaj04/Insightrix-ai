import json
from typing import Optional
from fastapi import APIRouter, HTTPException, Query

from ..database import (
    get_connection,
    parse_json_field,
    row_to_feedback_dict,
    row_to_recommendation_dict,
    utc_now_iso,
)
from ..schemas import ChatAskRequest
from ..services.groq_service import LLMService, LLMServiceError
from ..services.hindsight_service import HindsightService, HindsightUnavailableError

router = APIRouter(prefix="/api/chat", tags=["Ask Insightrix AI"])


@router.get("/history")
async def get_chat_history(
    session_id: str = Query(default="default"),
    product_scope: Optional[str] = Query(default=None),
):
    with get_connection() as conn:
        if product_scope and product_scope != "all":
            rows = conn.execute(
                "SELECT * FROM chat_messages WHERE session_id = ? AND product_scope = ? ORDER BY id ASC LIMIT 100",
                (session_id, product_scope),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM chat_messages WHERE session_id = ? ORDER BY id ASC LIMIT 100",
                (session_id,),
            ).fetchall()
    messages = []
    for r in rows:
        d = dict(r)
        d["cited_feedback_ids"] = parse_json_field(d.pop("cited_feedback_ids_json", "[]"), [])
        d["recalled_memories"] = parse_json_field(d.pop("recalled_memories_json", "[]"), [])
        messages.append(d)
    return {"session_id": session_id, "messages": messages}


@router.delete("/history")
async def clear_chat_history(session_id: str = Query(default="default")):
    with get_connection() as conn:
        conn.execute("DELETE FROM chat_messages WHERE session_id = ?", (session_id,))
    return {"cleared": True, "session_id": session_id}


@router.post("/ask")
async def ask_echomind(payload: ChatAskRequest):
    hindsight = HindsightService()
    llm = LLMService()

    prod_scope = (
        payload.product_name
        if payload.product_name and payload.product_name.lower() != "all"
        else None
    )
    scope_label = (
        f"{payload.company_name} / Product: {prod_scope}"
        if prod_scope
        else f"{payload.company_name} (Company-Wide across all products)"
    )

    # 1. Product-scoped or company-wide Hindsight Recall
    try:
        recall_res = await hindsight.recall_memories(
            query=payload.question,
            budget="mid",
            product_name=prod_scope,
            company_name=payload.company_name,
            max_tokens=1600,
        )
    except HindsightUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    # 2. Product-scoped or company-wide Hindsight Reflect (fall back gracefully to Recall + SQLite if Reflect times out)
    try:
        reflect_res = await hindsight.reflect_memories(
            query=(
                f"{payload.question}\n"
                "Ground your reflection strictly in retained customer feedback, recommendations, and product decisions. "
                "Cite feedback IDs, separate factual observations from suggestions, and distinguish correlation from causation."
            ),
            budget=payload.budget,
            product_name=prod_scope,
            company_name=payload.company_name,
        )
    except HindsightUnavailableError as exc:
        reflect_res = {
            "text": (
                f"Hindsight Recall retrieved {len(recall_res.get('memories', []))} relevant memories "
                f"(Reflect timed out/busy: {exc}). Synthesizing from recalled Hindsight facts and SQLite records."
            ),
            "source_feedback_ids": recall_res.get("source_feedback_ids", []),
            "latency_ms": None,
        }

    # 3. Exact SQLite counts + cited feedback records + active recommendations
    cited_ids: list[str] = []
    for fid in recall_res.get("source_feedback_ids", []) + reflect_res.get("source_feedback_ids", []):
        if fid and fid not in cited_ids:
            cited_ids.append(fid)

    cited_records = []
    with get_connection() as conn:
        if cited_ids:
            placeholders = ",".join("?" for _ in cited_ids)
            if prod_scope:
                rows = conn.execute(
                    f"SELECT * FROM feedback_records WHERE id IN ({placeholders}) AND product_name = ?",
                    [*cited_ids, prod_scope],
                ).fetchall()
            else:
                rows = conn.execute(
                    f"SELECT * FROM feedback_records WHERE id IN ({placeholders})",
                    cited_ids,
                ).fetchall()
            cited_records = [row_to_feedback_dict(r) for r in rows]

        where_scope = "WHERE company_name = ?"
        scope_params: list = [payload.company_name]
        if prod_scope:
            where_scope += " AND product_name = ?"
            scope_params.append(prod_scope)

        total_fb = conn.execute(
            f"SELECT COUNT(*) AS c FROM feedback_records {where_scope}", scope_params
        ).fetchone()["c"]
        neg_fb = conn.execute(
            f"SELECT COUNT(*) AS c FROM feedback_records {where_scope} AND sentiment = 'negative'",
            scope_params,
        ).fetchone()["c"]
        pos_fb = conn.execute(
            f"SELECT COUNT(*) AS c FROM feedback_records {where_scope} AND sentiment = 'positive'",
            scope_params,
        ).fetchone()["c"]
        feat_reqs = conn.execute(
            f"SELECT COUNT(*) AS c FROM feedback_records {where_scope} AND feedback_type IN ('Feature Request', 'Requirement')",
            scope_params,
        ).fetchone()["c"]

        prod_breakdown = [
            dict(r)
            for r in conn.execute(
                """
                SELECT product_name,
                       COUNT(*) AS total,
                       SUM(CASE WHEN sentiment = 'negative' THEN 1 ELSE 0 END) AS negative,
                       SUM(CASE WHEN sentiment = 'positive' THEN 1 ELSE 0 END) AS positive
                FROM feedback_records
                WHERE company_name = ?
                GROUP BY product_name
                """,
                (payload.company_name,),
            ).fetchall()
        ]

        dec_rows = conn.execute(
            f"SELECT id, product_name, title, decision_date, product_area, status FROM decisions {where_scope}",
            scope_params,
        ).fetchall()
        rec_rows = conn.execute(
            f"SELECT * FROM recommendations {where_scope} ORDER BY supporting_count DESC LIMIT 8",
            scope_params,
        ).fetchall()

        # Also include top matching SQLite rows when Hindsight citations are sparse
        if len(cited_records) < 5:
            extra = conn.execute(
                f"SELECT * FROM feedback_records {where_scope} ORDER BY created_at DESC LIMIT 8",
                scope_params,
            ).fetchall()
            seen = {c["id"] for c in cited_records}
            for er in extra:
                d = row_to_feedback_dict(er)
                if d["id"] not in seen:
                    cited_records.append(d)
                    seen.add(d["id"])
                    if d["id"] not in cited_ids:
                        cited_ids.append(d["id"])

    recommendations_ctx = [row_to_recommendation_dict(r) for r in rec_rows]
    metrics_context = {
        "scope": scope_label,
        "total_feedback_records": int(total_fb),
        "positive_records": int(pos_fb),
        "negative_records": int(neg_fb),
        "feature_requests_and_requirements": int(feat_reqs),
        "by_product": prod_breakdown if not prod_scope else [p for p in prod_breakdown if p["product_name"] == prod_scope],
        "tracked_decisions": [dict(d) for d in dec_rows],
    }

    recalled_memories = recall_res.get("memories", [])[:10]
    reflection_text = reflect_res.get("text", "")
    answer_text = reflection_text
    if llm.is_configured():
        try:
            answer_text = await llm.synthesize_chat_answer(
                question=payload.question,
                scope_label=scope_label,
                reflection_text=reflection_text,
                recalled_memories=recalled_memories,
                cited_feedback_records=cited_records,
                metrics_context=metrics_context,
                recommendations_context=recommendations_ctx,
            )
        except LLMServiceError:
            answer_text = reflection_text

    now = utc_now_iso()
    scope_val = prod_scope or "all"
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO chat_messages (session_id, product_scope, role, content, cited_feedback_ids_json, recalled_memories_json, reflection_text, created_at)
            VALUES (?, ?, 'user', ?, '[]', '[]', '', ?)
            """,
            (payload.session_id, scope_val, payload.question, now),
        )
        conn.execute(
            """
            INSERT INTO chat_messages (session_id, product_scope, role, content, cited_feedback_ids_json, recalled_memories_json, reflection_text, created_at)
            VALUES (?, ?, 'assistant', ?, ?, ?, ?, ?)
            """,
            (
                payload.session_id,
                scope_val,
                answer_text,
                json.dumps(cited_ids),
                json.dumps(recalled_memories[:8]),
                reflection_text,
                utc_now_iso(),
            ),
        )

    return {
        "question": payload.question,
        "product_scope": scope_val,
        "answer": answer_text,
        "reflection_text": reflection_text,
        "cited_feedback_ids": cited_ids,
        "cited_records": cited_records,
        "recalled_memories": recalled_memories,
        "hindsight_latency_ms": {
            "recall": recall_res.get("latency_ms"),
            "reflect": reflect_res.get("latency_ms"),
        },
    }
