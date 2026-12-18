from pathlib import Path

import pytest
from fastapi.testclient import TestClient


@pytest.fixture(autouse=True)
def isolated_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_echomind.db"
    monkeypatch.setenv("SQLITE_DB_PATH", str(db_file))
    monkeypatch.setenv("HINDSIGHT_BASE_URL", "http://127.0.0.1:19999")
    monkeypatch.setenv("HINDSIGHT_API_KEY", "")
    monkeypatch.setenv("GROQ_API_KEY", "")

    from app.config import get_settings

    get_settings.cache_clear()
    from app.database import init_db

    init_db()
    yield
    get_settings.cache_clear()


@pytest.fixture
def client():
    from app.main import app

    with TestClient(app) as c:
        yield c


def test_health_and_status(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    status = client.get("/api/status")
    assert status.status_code == 200
    data = status.json()
    assert data["hindsight"]["connected"] is False
    assert data["database"]["engine"] == "sqlite"


def test_manual_feedback_and_duplicate_prevention(client: TestClient):
    payload = {
        "company_name": "CloudDesk Corp",
        "product_name": "CloudDesk Analytics",
        "customer_name": "Alice Test",
        "company": "Acme Corp",
        "channel": "support_ticket",
        "rating": 2,
        "feedback_text": "Dashboard takes 20 seconds to load every morning.",
        "created_at": "2026-01-15T10:00:00Z",
        "run_ai": False,
    }
    r1 = client.post("/api/feedback", json=payload)
    assert r1.status_code == 201
    created = r1.json()
    assert created["id"].startswith("FB-")
    assert created["product_name"] == "CloudDesk Analytics"

    r2 = client.post("/api/feedback", json=payload)
    assert r2.status_code == 409


def test_csv_validation_and_ingestion(client: TestClient):
    bad_csv = b"name,comment\nBob,Missing required column\n"
    r_bad = client.post(
        "/api/feedback/upload-csv",
        files={"file": ("bad.csv", bad_csv, "text/csv")},
        data={"run_ai": "false", "retain_memory": "false"},
    )
    assert r_bad.status_code == 400

    good_csv = (
        b"id,company_name,product_name,customer_name,channel,rating,feedback_text,created_at\n"
        b"T-001,CloudDesk Corp,CloudDesk Billing,Bob,review,1,Invoice proration math is unclear,2026-02-10\n"
        b"T-001,CloudDesk Corp,CloudDesk Billing,Bob,review,1,Invoice proration math is unclear,2026-02-10\n"
    )
    r_ok = client.post(
        "/api/feedback/upload-csv",
        files={"file": ("good.csv", good_csv, "text/csv")},
        data={"run_ai": "false", "retain_memory": "false"},
    )
    assert r_ok.status_code == 200
    body = r_ok.json()
    assert body["inserted_count"] == 1
    assert body["duplicate_count"] == 1


def test_multi_product_clouddesk_demo_and_product_dashboards(client: TestClient):
    p1 = client.post("/api/demo/phase1?retain_to_hindsight=false")
    assert p1.status_code == 200
    assert p1.json()["inserted_count"] == 130

    p2 = client.post("/api/demo/phase2?retain_to_hindsight=false")
    assert p2.status_code == 200
    assert p2.json()["inserted_count"] == 45
    assert p2.json()["decision"]["id"] == "DEC-001"

    prods = client.get("/api/feedback/products")
    assert prods.status_code == 200
    prod_names = {p["name"] for p in prods.json()["products"]}
    assert "CloudDesk Analytics" in prod_names
    assert "CloudDesk Billing" in prod_names
    assert "CloudDesk Helpdesk" in prod_names
    assert "CloudDesk Mobile" in prod_names

    overview = client.get("/api/analytics/overview")
    assert overview.status_code == 200
    assert overview.json()["kpis"]["total_feedback"] == 175
    assert len(overview.json()["products_breakdown"]) >= 4

    # Strict product dashboard isolation check
    billing_dash = client.get("/api/analytics/product/CloudDesk%20Billing")
    assert billing_dash.status_code == 200
    b_data = billing_dash.json()
    assert b_data["product_name"] == "CloudDesk Billing"
    assert b_data["kpis"]["total_feedback"] > 0
    for c in b_data["recurring_complaints"]:
        assert c["product_name"] == "CloudDesk Billing"


def test_recommendations_generate_status_and_promote(client: TestClient):
    client.post("/api/demo/phase1?retain_to_hindsight=false")
    gen = client.post(
        "/api/recommendations/generate",
        json={"company_name": "CloudDesk Corp", "use_hindsight": False},
    )
    assert gen.status_code == 200
    recs = gen.json()["items"]
    assert len(recs) >= 3
    first = recs[0]
    assert len(first["supporting_feedback_ids"]) >= 2

    st = client.patch(
        f"/api/recommendations/{first['id']}/status",
        json={"status": "Approved"},
    )
    assert st.status_code == 200
    assert st.json()["status"] == "Approved"

    promoted = client.post(
        f"/api/recommendations/{first['id']}/promote",
        json={"decision_date": "2026-04-05", "status": "Approved"},
    )
    assert promoted.status_code == 201
    assert promoted.json()["recommendation_id"] == first["id"]


def test_hindsight_unavailable_never_fakes_memory(client: TestClient):
    r_recall = client.post("/api/memory/recall", json={"query": "slow dashboard"})
    assert r_recall.status_code == 503

    r_chat = client.post("/api/chat/ask", json={"question": "What are our top complaints?"})
    assert r_chat.status_code == 503

    ops = client.get("/api/memory/operations")
    assert ops.status_code == 200
    assert len(ops.json()["items"]) >= 1
    assert ops.json()["items"][0]["success"] is False


def test_sqlite_persistence_and_decision_lifecycle(client: TestClient):
    from app.config import get_settings
    from app.main import app

    fb = client.post(
        "/api/feedback",
        json={
            "id": "PERSIST-001",
            "company_name": "CloudDesk Corp",
            "product_name": "CloudDesk Analytics",
            "customer_name": "Persist User",
            "channel": "email",
            "rating": 2,
            "feedback_text": "Export hangs on large quarterly report.",
            "created_at": "2026-02-12",
            "run_ai": False,
        },
    )
    assert fb.status_code == 201

    dec = client.post(
        "/api/decisions",
        json={
            "id": "DEC-TEST",
            "company_name": "CloudDesk Corp",
            "product_name": "CloudDesk Analytics",
            "title": "Async Report Streaming",
            "decision_date": "2026-03-01",
            "related_feedback_ids": ["PERSIST-001"],
            "problem_addressed": "Report exports timing out",
            "product_area": "Reporting & Exports",
            "action_taken": "Stream CSV generation in background job",
            "expected_outcome": "Zero export timeouts",
            "status": "In Progress",
        },
    )
    assert dec.status_code == 201

    patch = client.patch(
        "/api/decisions/DEC-TEST",
        json={"status": "Completed", "actual_outcome": "Timeouts dropped in test"},
    )
    assert patch.status_code == 200
    assert patch.json()["status"] == "Completed"

    get_settings.cache_clear()
    with TestClient(app) as c2:
        assert c2.get("/api/feedback/PERSIST-001").status_code == 200
        assert c2.get("/api/decisions/DEC-TEST").json()["status"] == "Completed"
        assert c2.get("/docs").status_code == 200
