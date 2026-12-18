import asyncio
import logging
from typing import Any, Dict, List

from ..config import PROJECT_ROOT
from ..database import get_connection
from .feedback_service import FeedbackService
from .hindsight_service import HindsightService, HindsightUnavailableError
from .impact_service import ImpactService
from .recommendation_service import RecommendationService

logger = logging.getLogger("echomind.demo")

DATA_DIR = PROJECT_ROOT / "data"
PRE_CSV = DATA_DIR / "clouddesk_feedback_pre_update.csv"
POST_CSV = DATA_DIR / "clouddesk_feedback_post_update.csv"


class DemoService:
    def __init__(self) -> None:
        self.feedback_svc = FeedbackService()
        self.hindsight = HindsightService()
        self.impact_svc = ImpactService()
        self.rec_svc = RecommendationService()

    def get_demo_status(self) -> Dict[str, Any]:
        with get_connection() as conn:
            total = conn.execute("SELECT COUNT(*) AS c FROM feedback_records").fetchone()["c"]
            pre_count = conn.execute(
                "SELECT COUNT(*) AS c FROM feedback_records WHERE created_at < '2026-04-01'"
            ).fetchone()["c"]
            post_count = conn.execute(
                "SELECT COUNT(*) AS c FROM feedback_records WHERE created_at >= '2026-04-01'"
            ).fetchone()["c"]
            retained_count = conn.execute(
                "SELECT COUNT(*) AS c FROM feedback_records WHERE memory_status = 'retained'"
            ).fetchone()["c"]
            products_count = conn.execute("SELECT COUNT(*) AS c FROM products").fetchone()["c"]
            recs_count = conn.execute("SELECT COUNT(*) AS c FROM recommendations").fetchone()["c"]
            dec = conn.execute("SELECT * FROM decisions WHERE id = 'DEC-001'").fetchone()
            impact_count = conn.execute("SELECT COUNT(*) AS c FROM impact_reports").fetchone()["c"]
        return {
            "total_feedback": int(total),
            "pre_update_count": int(pre_count),
            "post_update_count": int(post_count),
            "retained_in_hindsight": int(retained_count),
            "products_count": int(products_count),
            "recommendations_count": int(recs_count),
            "decision_logged": bool(dec),
            "impact_reports_count": int(impact_count),
            "pre_csv_exists": PRE_CSV.exists(),
            "post_csv_exists": POST_CSV.exists(),
        }

    async def _retain_records_in_batches(
        self, fb_ids: List[str], batch_size: int = 5
    ) -> Dict[str, Any]:
        retained = 0
        hindsight_error = None
        records = [self.feedback_svc.get_feedback(fid) for fid in fb_ids]
        records = [r for r in records if r is not None and r.get("memory_status") != "retained"]

        for i in range(0, len(records), batch_size):
            if i > 0:
                await asyncio.sleep(0.25)
            chunk = records[i : i + batch_size]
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
                retained += len(chunk)
            except HindsightUnavailableError as exc:
                hindsight_error = str(exc)
                placeholders = ",".join("?" for _ in chunk_ids)
                with get_connection() as conn:
                    conn.execute(
                        f"""
                        UPDATE feedback_records
                        SET memory_status = 'failed',
                            hindsight_error = ?
                        WHERE id IN ({placeholders})
                        """,
                        [hindsight_error, *chunk_ids],
                    )
                break
        return {"retained": retained, "hindsight_error": hindsight_error}

    async def load_phase1_pre_update(self, retain_to_hindsight: bool = True) -> Dict[str, Any]:
        if not PRE_CSV.exists():
            raise FileNotFoundError(f"Missing dataset file: {PRE_CSV}")
        raw = PRE_CSV.read_bytes()
        ingest = await self.feedback_svc.ingest_csv_bytes(
            raw_bytes=raw,
            default_company_name="CloudDesk Corp",
            run_ai=False,
            retain_memory=False,
            max_ai_rows=0,
        )
        retain_summary = {"retained": 0, "hindsight_error": None}
        if retain_to_hindsight:
            with get_connection() as conn:
                rows = conn.execute(
                    "SELECT id FROM feedback_records WHERE created_at < '2026-04-01' AND memory_status != 'retained'"
                ).fetchall()
            pending_ids = [r["id"] for r in rows]
            retain_summary = await self._retain_records_in_batches(pending_ids, batch_size=15)

        return {
            "phase": "phase_1_pre_update",
            "inserted_count": ingest["inserted_count"],
            "duplicate_count": ingest["duplicate_count"],
            "retained_count": retain_summary["retained"],
            "hindsight_error": retain_summary["hindsight_error"],
            "status": self.get_demo_status(),
        }

    async def load_phase2_decision_and_post_update(
        self, retain_to_hindsight: bool = True
    ) -> Dict[str, Any]:
        if not POST_CSV.exists():
            raise FileNotFoundError(f"Missing dataset file: {POST_CSV}")

        existing_dec = self.impact_svc.get_decision("DEC-001")
        if not existing_dec:
            with get_connection() as conn:
                perf_rows = conn.execute(
                    """
                    SELECT id FROM feedback_records
                    WHERE created_at < '2026-04-01'
                      AND product_name = 'CloudDesk Analytics'
                      AND sentiment = 'negative'
                    ORDER BY created_at ASC
                    LIMIT 15
                    """
                ).fetchall()
            related_ids = [r["id"] for r in perf_rows]
            existing_dec = await self.impact_svc.create_decision(
                {
                    "id": "DEC-001",
                    "company_name": "CloudDesk Corp",
                    "product_name": "CloudDesk Analytics",
                    "title": "Optimize CloudDesk Analytics Query Engine & Virtualized Charts",
                    "decision_date": "2026-04-01",
                    "related_feedback_ids": related_ids,
                    "problem_addressed": (
                        "Recurring Q1 2026 performance degradation in CloudDesk Analytics: slow dashboard "
                        "loads in Jan, SLA report 504 timeouts in Feb, and browser tab freezes in March."
                    ),
                    "product_area": "Dashboard & Analytics",
                    "action_taken": (
                        "Shipped pre-aggregated SQL rollup tables, Redis KPI caching, async CSV report "
                        "streaming, and virtualized 90-day analytics chart rendering."
                    ),
                    "expected_outcome": (
                        "Reduce dashboard load times below 2s, eliminate browser freezes, and lower "
                        "CloudDesk Analytics negative feedback."
                    ),
                    "actual_outcome": "Shipped April 1, 2026 — evaluate post-update feedback in Impact Analysis.",
                    "implementation_notes": "Rolled out across CloudDesk Analytics workspaces on April 1.",
                    "unresolved_requirements": ["Annual >250k row raw audit export optimization"],
                    "status": "Completed",
                }
            )

        raw = POST_CSV.read_bytes()
        ingest = await self.feedback_svc.ingest_csv_bytes(
            raw_bytes=raw,
            default_company_name="CloudDesk Corp",
            run_ai=False,
            retain_memory=False,
            max_ai_rows=0,
        )
        retain_summary = {"retained": 0, "hindsight_error": None}
        if retain_to_hindsight:
            with get_connection() as conn:
                rows = conn.execute(
                    "SELECT id FROM feedback_records WHERE created_at >= '2026-04-01' AND memory_status != 'retained'"
                ).fetchall()
            pending_ids = [r["id"] for r in rows]
            retain_summary = await self._retain_records_in_batches(pending_ids, batch_size=15)

        return {
            "phase": "phase_2_post_update",
            "decision": existing_dec,
            "inserted_count": ingest["inserted_count"],
            "duplicate_count": ingest["duplicate_count"],
            "retained_count": retain_summary["retained"],
            "hindsight_error": retain_summary["hindsight_error"],
            "status": self.get_demo_status(),
        }

    def reset_local_demo(self) -> Dict[str, Any]:
        with get_connection() as conn:
            conn.execute("DELETE FROM impact_reports")
            conn.execute("DELETE FROM chat_messages")
            conn.execute("DELETE FROM memory_operations")
            conn.execute("DELETE FROM recommendations")
            conn.execute("DELETE FROM decisions")
            conn.execute("DELETE FROM feedback_records")
            conn.execute("DELETE FROM products")
            conn.execute("DELETE FROM companies")
        return {"reset": True, "status": self.get_demo_status()}
