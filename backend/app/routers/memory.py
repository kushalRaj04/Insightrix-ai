from typing import Optional
from fastapi import APIRouter, HTTPException, Query

from ..database import get_connection, parse_json_field
from ..schemas import RecallRequest, ReflectRequest
from ..services.hindsight_service import HindsightService, HindsightUnavailableError

router = APIRouter(prefix="/api/memory", tags=["Hindsight Memory Explorer"])


@router.get("/operations")
async def list_memory_operations(
    operation_type: Optional[str] = Query(default=None),
    product_scope: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=300),
):
    clauses = []
    params = []
    if operation_type and operation_type != "all":
        clauses.append("operation_type = ?")
        params.append(operation_type)
    if product_scope and product_scope != "all":
        clauses.append("product_scope = ?")
        params.append(product_scope)
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with get_connection() as conn:
        rows = conn.execute(
            f"SELECT * FROM memory_operations {where} ORDER BY id DESC LIMIT ?",
            [*params, limit],
        ).fetchall()
        counts_rows = conn.execute(
            """
            SELECT operation_type, COUNT(*) AS total,
                   SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) AS succeeded
            FROM memory_operations
            GROUP BY operation_type
            """
        ).fetchall()

    items = []
    for r in rows:
        d = dict(r)
        d["success"] = bool(d["success"])
        d["related_feedback_ids"] = parse_json_field(
            d.pop("related_feedback_ids_json", "[]"), []
        )
        d["request_payload"] = parse_json_field(d.pop("request_payload_json", "{}"), {})
        d["response_summary"] = parse_json_field(d.pop("response_summary_json", "{}"), {})
        items.append(d)

    return {
        "items": items,
        "summary": [dict(c) for c in counts_rows],
    }


@router.get("/bank")
async def list_hindsight_bank_memories(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    search_query: Optional[str] = Query(default=None),
    memory_type: Optional[str] = Query(default=None),
    product_name: Optional[str] = Query(default=None),
):
    hindsight = HindsightService()
    try:
        data = await hindsight.list_bank_memories(
            limit=limit,
            offset=offset,
            search_query=search_query,
            memory_type=memory_type,
            product_name=product_name,
        )
        with get_connection() as conn:
            fb_ids = {r[0] for r in conn.execute("SELECT id FROM feedback_records").fetchall()}
            dec_ids = {r[0] for r in conn.execute("SELECT id FROM decisions").fetchall()}
        known_ids = fb_ids | dec_ids
        for item in data.get("items") or []:
            fid = item.get("source_feedback_id") or item.get("document_id")
            item["in_sqlite"] = bool(fid and fid in known_ids)
        return data
    except HindsightUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/recall")
async def trigger_recall(payload: RecallRequest):
    hindsight = HindsightService()
    try:
        return await hindsight.recall_memories(
            query=payload.query,
            budget=payload.budget,
            product_name=payload.product_name,
            company_name=payload.company_name,
            tags=payload.tags,
            max_tokens=payload.max_tokens,
        )
    except HindsightUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/reflect")
async def trigger_reflect(payload: ReflectRequest):
    hindsight = HindsightService()
    try:
        return await hindsight.reflect_memories(
            query=payload.query,
            budget=payload.budget,
            product_name=payload.product_name,
            company_name=payload.company_name,
            tags=payload.tags,
        )
    except HindsightUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
