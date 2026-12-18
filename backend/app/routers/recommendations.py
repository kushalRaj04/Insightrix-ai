from typing import Optional
from fastapi import APIRouter, HTTPException, Query

from ..schemas import (
    PromoteRecommendationRequest,
    RecommendationGenerateRequest,
    RecommendationStatusUpdate,
)
from ..services.recommendation_service import RecommendationService

router = APIRouter(prefix="/api/recommendations", tags=["Product Improvement Intelligence"])


@router.get("")
async def list_recommendations(
    company_name: Optional[str] = Query(default=None),
    product_name: Optional[str] = Query(default=None),
    kind: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
):
    svc = RecommendationService()
    items = svc.list_recommendations(
        company_name=company_name,
        product_name=product_name,
        kind=kind,
        status=status,
    )
    cross_themes = svc.compute_cross_product_themes(company_name=company_name)
    return {"items": items, "cross_product_themes": cross_themes}


@router.post("/generate")
async def generate_recommendations(payload: RecommendationGenerateRequest):
    svc = RecommendationService()
    return await svc.generate_recommendations(
        company_name=payload.company_name,
        product_name=payload.product_name,
        use_hindsight=payload.use_hindsight,
    )


@router.patch("/{rec_id}/status")
async def update_recommendation_status(rec_id: str, payload: RecommendationStatusUpdate):
    svc = RecommendationService()
    try:
        updated = svc.update_status(rec_id, payload.status)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not updated:
        raise HTTPException(status_code=404, detail="Recommendation not found.")
    return updated


@router.post("/{rec_id}/promote", status_code=201)
async def promote_recommendation_to_decision(
    rec_id: str, payload: PromoteRecommendationRequest
):
    svc = RecommendationService()
    try:
        return await svc.promote_to_decision(
            rec_id=rec_id,
            decision_date=payload.decision_date,
            action_taken=payload.action_taken,
            implementation_notes=payload.implementation_notes,
            status=payload.status,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
