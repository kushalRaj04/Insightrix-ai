from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from app.services.hindsight_service import HindsightService, HindsightUnavailableError


@pytest.fixture
def isolated_hindsight_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_reflect.db"
    monkeypatch.setenv("SQLITE_DB_PATH", str(db_file))
    monkeypatch.setenv("HINDSIGHT_BASE_URL", "http://127.0.0.1:8888")
    monkeypatch.setenv("HINDSIGHT_API_KEY", "")
    monkeypatch.setenv("GROQ_API_KEY", "")
    from app.config import get_settings
    from app.database import init_db

    get_settings.cache_clear()
    init_db()
    yield
    get_settings.cache_clear()


@pytest.mark.anyio
async def test_reflect_hierarchical_batch_fallback(isolated_hindsight_env, monkeypatch):
    """When Hindsight reflect hits a token-limit error, reflect_memories recalls product-scoped
    memories, runs Hindsight Reflect on small batches, and combines them with a final Reflect call.
    """
    svc = HindsightService()
    monkeypatch.setattr(svc, "ensure_bank", AsyncMock(return_value=True))

    calls = []

    async def fake_areflect(**kwargs):
        calls.append(kwargs)
        if len(calls) == 1:
            raise RuntimeError("LLM output exceeded token limits (ollama/qwen2.5:3b, scope=reflect)")
        if len(calls) in (2, 3):
            return {
                "text": f"Batch {len(calls) - 1} summary citing CD-010 and CD-011.",
                "based_on": [{"text": "Ticket lag [CD-010]", "metadata": {"product_name": "CloudDesk Helpdesk", "feedback_id": "CD-010"}}],
                "structured_output": None,
                "trace": None,
            }
        return {
            "text": "Combined Helpdesk reflection highlighting ticket routing latency (CD-010, CD-011).",
            "based_on": [
                {
                    "text": "Helpdesk ticket routing delay [CD-010]",
                    "metadata": {"product_name": "CloudDesk Helpdesk", "feedback_id": "CD-010"},
                }
            ],
            "structured_output": None,
            "trace": None,
        }

    recalled_items = [
        {
            "text": f"Feedback CD-01{i} for CloudDesk Helpdesk SLA queue slow",
            "metadata": {"product_name": "CloudDesk Helpdesk", "feedback_id": f"CD-01{i}"},
        }
        for i in range(6)
    ] + [
        {
            "text": "Unrelated Billing invoice bug [CD-099]",
            "metadata": {"product_name": "CloudDesk Billing", "feedback_id": "CD-099"},
        }
    ]

    fake_client = SimpleNamespace(
        areflect=fake_areflect,
        arecall=AsyncMock(return_value=SimpleNamespace(results=recalled_items)),
        aclose=AsyncMock(),
    )
    monkeypatch.setattr(svc, "_build_client", lambda: fake_client)

    res = await svc.reflect_memories(
        query="Summarize recurring complaints for CloudDesk Helpdesk.",
        budget="low",
        product_name="CloudDesk Helpdesk",
    )

    assert len(calls) == 4  # 1 initial fail + 2 batches (6 memories / 4) + 1 final combine
    assert "CD-010" in res["source_feedback_ids"]
    assert "CD-099" not in res["source_feedback_ids"]
    assert "Combined Helpdesk reflection" in res["text"]
    assert res["product_scope"] == "CloudDesk Helpdesk"


@pytest.mark.anyio
async def test_reflect_token_limit_graceful_error_when_empty_recall(isolated_hindsight_env, monkeypatch):
    """If batch fallback finds no product-scoped memories, raises a clear user-friendly error."""
    svc = HindsightService()
    monkeypatch.setattr(svc, "ensure_bank", AsyncMock(return_value=True))

    fake_client = SimpleNamespace(
        areflect=AsyncMock(
            side_effect=RuntimeError("LLM output exceeded token limits (ollama/qwen2.5:3b, scope=reflect)")
        ),
        arecall=AsyncMock(return_value=SimpleNamespace(results=[])),
        aclose=AsyncMock(),
    )
    monkeypatch.setattr(svc, "_build_client", lambda: fake_client)

    with pytest.raises(HindsightUnavailableError) as exc_info:
        await svc.reflect_memories(
            query="Summarize CloudDesk Helpdesk",
            budget="low",
            product_name="CloudDesk Helpdesk",
        )

    assert "token limit" in str(exc_info.value).lower()
    assert "HINDSIGHT_API_LLM_OLLAMA_NUM_CTX" in str(exc_info.value)


@pytest.mark.anyio
async def test_reflect_resolves_hindsight_uuids_and_caches_bank_init(isolated_hindsight_env, monkeypatch):
    """Reflect maps internal Hindsight memory UUIDs back to feedback IDs and caches ensure_bank."""
    from app.services import hindsight_service as hs_mod

    hs_mod._INITIALIZED_BANKS.clear()
    svc1 = HindsightService()
    svc2 = HindsightService()
    raw_uuid = "e94223cb-04ad-46a5-b648-9f6615adc743"

    create_calls = 0

    async def fake_acreate_bank(**kwargs):
        nonlocal create_calls
        create_calls += 1

    fake_client = SimpleNamespace(
        acreate_bank=fake_acreate_bank,
        aupdate_bank_config=AsyncMock(),
        areflect=AsyncMock(
            return_value={
                "text": f"Feedback ID {raw_uuid} shows slow 90-day trend view.",
                "based_on": [
                    {
                        "id": raw_uuid,
                        "document_id": "CD-0042",
                        "text": "Customer Feedback [CD-0042] slow 90-day trend",
                        "metadata": {"product_name": "CloudDesk Analytics"},
                    }
                ],
                "structured_output": None,
                "trace": None,
            }
        ),
        aclose=AsyncMock(),
    )
    monkeypatch.setattr(svc1, "_build_client", lambda: fake_client)
    monkeypatch.setattr(svc2, "_build_client", lambda: fake_client)

    res = await svc1.reflect_memories(
        query="Summarize analytics trend lag.",
        budget="low",
        product_name="CloudDesk Analytics",
    )
    await svc2.ensure_bank()

    assert create_calls == 1
    assert raw_uuid not in res["text"]
    assert "CD-0042" in res["text"]
    assert res["source_feedback_ids"] == ["CD-0042"]
