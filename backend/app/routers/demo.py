from fastapi import APIRouter, Query

from ..services.demo_service import DemoService

router = APIRouter(prefix="/api/demo", tags=["CloudDesk Signature Demo"])


@router.get("/status")
async def demo_status():
    return DemoService().get_demo_status()


@router.post("/phase1")
async def run_demo_phase1(retain_to_hindsight: bool = Query(default=True)):
    return await DemoService().load_phase1_pre_update(
        retain_to_hindsight=retain_to_hindsight
    )


@router.post("/phase2")
async def run_demo_phase2(retain_to_hindsight: bool = Query(default=True)):
    return await DemoService().load_phase2_decision_and_post_update(
        retain_to_hindsight=retain_to_hindsight
    )


@router.post("/reset")
async def reset_demo():
    return DemoService().reset_local_demo()
