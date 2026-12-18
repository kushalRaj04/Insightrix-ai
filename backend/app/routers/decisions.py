from typing import Optional
from fastapi import APIRouter, HTTPException, Query

from ..schemas import DecisionCreate, DecisionUpdate
from ..services.hindsight_service import HindsightUnavailableError
from ..services.impact_service import ImpactService

router = APIRouter(prefix="/api/decisions", tags=["Decisions & Impact Analysis"])


@router.get("")
async def list_decisions(
    company_name: Optional[str] = Query(default=None),
    product_name: Optional[str] = Query(default=None),
):
    svc = ImpactService()
    return {"items": svc.list_decisions(company_name=company_name, product_name=product_name)}


@router.post("", status_code=201)
async def create_decision(payload: DecisionCreate):
    svc = ImpactService()
    return await svc.create_decision(payload.model_dump())


@router.get("/impact-reports")
async def list_impact_reports(decision_id: Optional[str] = Query(default=None)):
    svc = ImpactService()
    return {"items": svc.list_impact_reports(decision_id=decision_id)}


@router.get("/{decision_id}")
async def get_decision(decision_id: str):
    svc = ImpactService()
    dec = svc.get_decision(decision_id)
    if not dec:
        raise HTTPException(status_code=404, detail="Decision not found.")
    return dec


@router.patch("/{decision_id}")
async def update_decision(decision_id: str, payload: DecisionUpdate):
    svc = ImpactService()
    updated = await svc.update_decision(decision_id, payload.model_dump(exclude_unset=True))
    if not updated:
        raise HTTPException(status_code=404, detail="Decision not found.")
    return updated


@router.post("/{decision_id}/impact")
async def run_impact_analysis(decision_id: str):
    svc = ImpactService()
    try:
        return await svc.analyze_decision_impact(decision_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except HindsightUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
