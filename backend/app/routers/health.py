from fastapi import APIRouter

from ..config import get_settings
from ..database import get_connection
from ..services.groq_service import LLMService
from ..services.hindsight_service import HindsightService

router = APIRouter(prefix="/api", tags=["Health & Status"])


def _mask_secret(val: str) -> str:
    s = (val or "").strip()
    if not s:
        return ""
    if len(s) <= 8:
        return "****"
    return f"{s[:4]}...{s[-4:]}"


@router.get("/health")
async def health_check():
    return {"status": "ok", "service": "Insightrix AI Backend"}


@router.get("/status")
async def system_status():
    settings = get_settings()
    hindsight_svc = HindsightService()
    llm_svc = LLMService()

    hindsight_status = await hindsight_svc.check_connection()
    llm_status = await llm_svc.check_connection()

    with get_connection() as conn:
        fb_total = conn.execute("SELECT COUNT(*) AS c FROM feedback_records").fetchone()["c"]
        fb_retained = conn.execute(
            "SELECT COUNT(*) AS c FROM feedback_records WHERE memory_status = 'retained'"
        ).fetchone()["c"]
        dec_total = conn.execute("SELECT COUNT(*) AS c FROM decisions").fetchone()["c"]
        mem_ops_total = conn.execute("SELECT COUNT(*) AS c FROM memory_operations").fetchone()["c"]

    return {
        "app_name": settings.app_name,
        "environment": settings.app_env,
        "hindsight": {
            **hindsight_status,
            "api_key_masked": _mask_secret(settings.hindsight_api_key),
        },
        "llm": {
            **llm_status,
            "groq_api_key_masked": _mask_secret(settings.groq_api_key),
            "ollama_base_url": settings.ollama_base_url,
        },
        "database": {
            "engine": "sqlite",
            "feedback_total": int(fb_total),
            "feedback_retained_in_hindsight": int(fb_retained),
            "decisions_total": int(dec_total),
            "memory_operations_logged": int(mem_ops_total),
        },
    }
