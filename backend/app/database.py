import hashlib
import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Generator, List, Optional

from .config import get_settings


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def compute_content_hash(
    channel: str,
    created_at: str,
    customer_name: str,
    feedback_text: str,
    product_name: str = "Unassigned",
) -> str:
    normalized = "|".join(
        [
            (channel or "").strip().lower(),
            (created_at or "").strip()[:10],
            (customer_name or "").strip().lower(),
            (product_name or "Unassigned").strip().lower(),
            " ".join((feedback_text or "").strip().lower().split()),
        ]
    )
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def get_db_path() -> Path:
    path = Path(get_settings().sqlite_db_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


@contextmanager
def get_connection() -> Generator[sqlite3.Connection, None, None]:
    conn = sqlite3.connect(str(get_db_path()), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _ensure_columns(conn: sqlite3.Connection, table: str, columns: Dict[str, str]) -> None:
    existing = {
        row["name"] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()
    }
    for col_name, col_def in columns.items():
        if col_name not in existing:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}")


def init_db() -> None:
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS companies (
                id TEXT PRIMARY KEY,
                name TEXT UNIQUE NOT NULL,
                description TEXT DEFAULT '',
                is_synthetic INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS products (
                id TEXT PRIMARY KEY,
                company_name TEXT NOT NULL,
                name TEXT NOT NULL,
                description TEXT DEFAULT '',
                is_synthetic INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                UNIQUE(company_name, name)
            );

            CREATE TABLE IF NOT EXISTS feedback_records (
                id TEXT PRIMARY KEY,
                company_name TEXT NOT NULL DEFAULT 'CloudDesk Corp',
                product_name TEXT NOT NULL DEFAULT 'Unassigned',
                customer_name TEXT NOT NULL DEFAULT 'Anonymous',
                customer_email TEXT DEFAULT '',
                company TEXT DEFAULT '',
                channel TEXT NOT NULL,
                rating INTEGER,
                feedback_text TEXT NOT NULL,
                created_at TEXT NOT NULL,
                content_hash TEXT UNIQUE NOT NULL,
                is_synthetic INTEGER NOT NULL DEFAULT 0,
                sentiment TEXT,
                feedback_type TEXT,
                topic TEXT,
                category TEXT,
                product_area TEXT,
                main_point TEXT,
                possible_root_cause TEXT,
                severity TEXT,
                priority TEXT,
                customer_impact TEXT,
                requested_improvement TEXT,
                suggested_action TEXT,
                analysis_status TEXT NOT NULL DEFAULT 'pending',
                analysis_provider TEXT,
                analysis_error TEXT,
                recalled_context_json TEXT DEFAULT '[]',
                memory_status TEXT NOT NULL DEFAULT 'pending',
                hindsight_document_id TEXT,
                hindsight_error TEXT,
                analyzed_at TEXT,
                ingested_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS recommendations (
                id TEXT PRIMARY KEY,
                company_name TEXT NOT NULL DEFAULT 'CloudDesk Corp',
                product_name TEXT NOT NULL DEFAULT 'Unassigned',
                affected_feature TEXT NOT NULL,
                recommendation_kind TEXT NOT NULL DEFAULT 'existing_feature_improvement',
                title TEXT NOT NULL,
                problem_description TEXT NOT NULL,
                what_to_improve TEXT NOT NULL,
                implementation_direction TEXT NOT NULL,
                why_necessary TEXT NOT NULL,
                priority TEXT NOT NULL DEFAULT 'Medium',
                severity TEXT NOT NULL DEFAULT 'medium',
                customer_impact TEXT NOT NULL,
                supporting_count INTEGER NOT NULL DEFAULT 0,
                supporting_feedback_ids_json TEXT NOT NULL DEFAULT '[]',
                supporting_quotes_json TEXT NOT NULL DEFAULT '[]',
                historical_context TEXT NOT NULL DEFAULT '',
                expected_benefit TEXT NOT NULL,
                confidence_level TEXT NOT NULL DEFAULT 'medium',
                evidence_limitations TEXT NOT NULL DEFAULT '',
                source_origin TEXT NOT NULL DEFAULT 'ai_inferred',
                status TEXT NOT NULL DEFAULT 'Suggested by AI',
                linked_decision_id TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS decisions (
                id TEXT PRIMARY KEY,
                company_name TEXT NOT NULL DEFAULT 'CloudDesk Corp',
                product_name TEXT NOT NULL DEFAULT 'CloudDesk Analytics',
                recommendation_id TEXT,
                title TEXT NOT NULL,
                decision_date TEXT NOT NULL,
                related_feedback_ids_json TEXT NOT NULL DEFAULT '[]',
                problem_addressed TEXT NOT NULL,
                product_area TEXT NOT NULL,
                action_taken TEXT NOT NULL,
                expected_outcome TEXT NOT NULL,
                actual_outcome TEXT DEFAULT '',
                implementation_notes TEXT DEFAULT '',
                unresolved_requirements_json TEXT NOT NULL DEFAULT '[]',
                status TEXT NOT NULL DEFAULT 'Proposed',
                memory_status TEXT NOT NULL DEFAULT 'pending',
                hindsight_document_id TEXT,
                hindsight_error TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS memory_operations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                operation_type TEXT NOT NULL,
                bank_id TEXT NOT NULL,
                product_scope TEXT DEFAULT 'company_wide',
                query_or_summary TEXT NOT NULL,
                related_feedback_ids_json TEXT NOT NULL DEFAULT '[]',
                request_payload_json TEXT NOT NULL DEFAULT '{}',
                response_summary_json TEXT NOT NULL DEFAULT '{}',
                success INTEGER NOT NULL,
                latency_ms INTEGER DEFAULT 0,
                error_message TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS chat_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL,
                product_scope TEXT DEFAULT 'all',
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                cited_feedback_ids_json TEXT NOT NULL DEFAULT '[]',
                recalled_memories_json TEXT NOT NULL DEFAULT '[]',
                reflection_text TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS impact_reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                decision_id TEXT NOT NULL,
                before_metrics_json TEXT NOT NULL,
                after_metrics_json TEXT NOT NULL,
                recalled_memories_json TEXT NOT NULL DEFAULT '[]',
                hindsight_reflection TEXT NOT NULL,
                verdict TEXT NOT NULL,
                confidence TEXT NOT NULL,
                correlation_vs_causation_note TEXT NOT NULL,
                cited_feedback_ids_json TEXT NOT NULL DEFAULT '[]',
                created_at TEXT NOT NULL,
                FOREIGN KEY (decision_id) REFERENCES decisions(id) ON DELETE CASCADE
            );
            """
        )

        _ensure_columns(
            conn,
            "feedback_records",
            {
                "company_name": "TEXT NOT NULL DEFAULT 'CloudDesk Corp'",
                "product_name": "TEXT NOT NULL DEFAULT 'Unassigned'",
                "feedback_type": "TEXT",
                "severity": "TEXT",
                "customer_impact": "TEXT",
                "requested_improvement": "TEXT",
            },
        )
        _ensure_columns(
            conn,
            "decisions",
            {
                "company_name": "TEXT NOT NULL DEFAULT 'CloudDesk Corp'",
                "product_name": "TEXT NOT NULL DEFAULT 'CloudDesk Analytics'",
                "recommendation_id": "TEXT",
                "implementation_notes": "TEXT DEFAULT ''",
                "unresolved_requirements_json": "TEXT NOT NULL DEFAULT '[]'",
            },
        )
        _ensure_columns(
            conn,
            "memory_operations",
            {"product_scope": "TEXT DEFAULT 'company_wide'"},
        )
        _ensure_columns(
            conn,
            "chat_messages",
            {"product_scope": "TEXT DEFAULT 'all'"},
        )

        conn.executescript(
            """
            CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback_records(created_at);
            CREATE INDEX IF NOT EXISTS idx_feedback_sentiment ON feedback_records(sentiment);
            CREATE INDEX IF NOT EXISTS idx_feedback_product ON feedback_records(product_name);
            CREATE INDEX IF NOT EXISTS idx_feedback_company ON feedback_records(company_name);
            CREATE INDEX IF NOT EXISTS idx_feedback_type ON feedback_records(feedback_type);
            CREATE INDEX IF NOT EXISTS idx_feedback_memory_status ON feedback_records(memory_status);
            CREATE INDEX IF NOT EXISTS idx_rec_product ON recommendations(product_name);
            CREATE INDEX IF NOT EXISTS idx_mem_ops_type ON memory_operations(operation_type);
            """
        )


def parse_json_field(value: Optional[str], default: Any) -> Any:
    if not value:
        return default
    try:
        return json.loads(value)
    except Exception:
        return default


def register_company_and_product(
    company_name: str, product_name: str, is_synthetic: bool = False
) -> None:
    c_name = (company_name or "CloudDesk Corp").strip() or "CloudDesk Corp"
    p_name = (product_name or "Unassigned").strip() or "Unassigned"
    now = utc_now_iso()
    c_id = "COMP-" + hashlib.md5(c_name.lower().encode("utf-8")).hexdigest()[:8].upper()
    p_id = "PROD-" + hashlib.md5(f"{c_name}|{p_name}".lower().encode("utf-8")).hexdigest()[:8].upper()

    with get_connection() as conn:
        conn.execute(
            """
            INSERT OR IGNORE INTO companies (id, name, description, is_synthetic, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (c_id, c_name, "", 1 if is_synthetic else 0, now),
        )
        conn.execute(
            """
            INSERT OR IGNORE INTO products (id, company_name, name, description, is_synthetic, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (p_id, c_name, p_name, "", 1 if is_synthetic else 0, now),
        )


def row_to_feedback_dict(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    d["is_synthetic"] = bool(d.get("is_synthetic", 0))
    d["recalled_context"] = parse_json_field(d.pop("recalled_context_json", "[]"), [])
    return d


def row_to_decision_dict(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    d["related_feedback_ids"] = parse_json_field(
        d.pop("related_feedback_ids_json", "[]"), []
    )
    d["unresolved_requirements"] = parse_json_field(
        d.pop("unresolved_requirements_json", "[]"), []
    )
    return d


def row_to_recommendation_dict(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    d["supporting_feedback_ids"] = parse_json_field(
        d.pop("supporting_feedback_ids_json", "[]"), []
    )
    d["supporting_quotes"] = parse_json_field(
        d.pop("supporting_quotes_json", "[]"), []
    )
    return d


def log_memory_operation(
    operation_type: str,
    bank_id: str,
    query_or_summary: str,
    product_scope: str = "company_wide",
    related_feedback_ids: Optional[List[str]] = None,
    request_payload: Optional[Dict[str, Any]] = None,
    response_summary: Optional[Dict[str, Any]] = None,
    success: bool = True,
    latency_ms: int = 0,
    error_message: str = "",
) -> int:
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO memory_operations (
                operation_type, bank_id, product_scope, query_or_summary,
                related_feedback_ids_json, request_payload_json,
                response_summary_json, success, latency_ms,
                error_message, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                operation_type,
                bank_id,
                product_scope,
                query_or_summary,
                json.dumps(related_feedback_ids or []),
                json.dumps(request_payload or {}),
                json.dumps(response_summary or {}),
                1 if success else 0,
                latency_ms,
                error_message,
                utc_now_iso(),
            ),
        )
        return int(cursor.lastrowid)
