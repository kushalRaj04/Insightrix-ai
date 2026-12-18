from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile

from ..schemas import FeedbackCreate
from ..services.feedback_service import FeedbackService

router = APIRouter(prefix="/api/feedback", tags=["Feedback"])


@router.get("/products")
async def list_companies_and_products():
    return FeedbackService().list_companies_and_products()


@router.get("")
async def list_feedback(
    company_name: Optional[str] = Query(default=None),
    product_name: Optional[str] = Query(default=None),
    sentiment: Optional[str] = Query(default=None),
    feedback_type: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    product_area: Optional[str] = Query(default=None),
    channel: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    memory_status: Optional[str] = Query(default=None),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
):
    svc = FeedbackService()
    return svc.list_feedback(
        company_name=company_name,
        product_name=product_name,
        sentiment=sentiment,
        feedback_type=feedback_type,
        category=category,
        product_area=product_area,
        channel=channel,
        priority=priority,
        memory_status=memory_status,
        date_from=date_from,
        date_to=date_to,
        search=search,
        limit=limit,
        offset=offset,
    )


@router.post("", status_code=201)
async def create_feedback(payload: FeedbackCreate):
    svc = FeedbackService()
    record, is_dup = svc.insert_feedback_record(payload.model_dump())
    if is_dup:
        raise HTTPException(
            status_code=409,
            detail=f"Duplicate feedback detected (matches existing ID {record['id']}).",
        )
    if payload.run_ai:
        record = await svc.process_feedback_item(
            record["id"], run_llm=True, run_hindsight=True
        )
    return record


@router.post("/upload-csv")
async def upload_csv(
    file: UploadFile = File(...),
    company_name: str = Form(default="CloudDesk Corp"),
    product_name: str = Form(default="Unassigned"),
    run_ai: bool = Form(default=True),
    retain_memory: bool = Form(default=True),
    max_ai_rows: int = Form(default=10),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a valid .csv file.")
    raw = await file.read()
    svc = FeedbackService()
    try:
        return await svc.ingest_csv_bytes(
            raw_bytes=raw,
            default_company_name=company_name,
            default_product_name=product_name,
            run_ai=run_ai,
            retain_memory=retain_memory,
            max_ai_rows=max(0, min(max_ai_rows, 100)),
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/sync-pending")
async def sync_pending(limit: int = Query(default=30, ge=1, le=200)):
    svc = FeedbackService()
    return await svc.sync_pending(limit=limit)


@router.get("/{feedback_id}")
async def get_feedback(feedback_id: str):
    svc = FeedbackService()
    rec = svc.get_feedback(feedback_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Feedback record not found.")
    return rec


@router.post("/{feedback_id}/analyze")
async def analyze_feedback(feedback_id: str):
    svc = FeedbackService()
    rec = svc.get_feedback(feedback_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Feedback record not found.")
    return await svc.process_feedback_item(feedback_id, run_llm=True, run_hindsight=True)


@router.delete("/{feedback_id}")
async def delete_feedback(feedback_id: str):
    svc = FeedbackService()
    if not svc.delete_feedback(feedback_id):
        raise HTTPException(status_code=404, detail="Feedback record not found.")
    return {"deleted": True, "id": feedback_id}
