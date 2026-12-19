import json
import logging
import re
from typing import Any, Dict, List, Optional

import httpx
from groq import AsyncGroq

from ..config import get_settings

logger = logging.getLogger("echomind.llm")

ALLOWED_SENTIMENTS = {"positive", "negative", "neutral"}
ALLOWED_SEVERITIES = {"critical", "high", "medium", "low"}
ALLOWED_TYPES = {
    "Complaint",
    "Feature Request",
    "Requirement",
    "Suggestion",
    "Praise",
    "General Feedback",
}


class LLMServiceError(Exception):
    """Raised when LLM inference fails or is unconfigured."""


def _extract_json_object(raw_text: str) -> Dict[str, Any]:
    text = (raw_text or "").strip()
    if not text:
        raise LLMServiceError("Empty response from LLM.")

    fenced = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
    if fenced:
        text = fenced.group(1)
    else:
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            text = text[start : end + 1]

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError as exc:
        raise LLMServiceError(f"Invalid JSON returned by LLM: {exc}") from exc

    if not isinstance(parsed, dict):
        raise LLMServiceError("LLM JSON response is not an object.")
    return parsed


class LLMService:
    def __init__(self) -> None:
        self.settings = get_settings()

    def is_configured(self) -> bool:
        if self.settings.llm_provider == "ollama":
            return bool(self.settings.ollama_base_url)
        return bool(self.settings.groq_api_key.strip())

    async def _check_ollama(self) -> Dict[str, Any]:
        try:
            base = self.settings.ollama_base_url.rstrip("/").replace("/v1", "")
            async with httpx.AsyncClient(timeout=6.0) as client:
                resp = await client.get(f"{base}/api/tags")
            if resp.status_code == 200:
                models = [m.get("name") for m in resp.json().get("models", [])]
                return {
                    "provider": "ollama",
                    "model": self.settings.ollama_model,
                    "configured": True,
                    "connected": True,
                    "available_models": models,
                    "error": None,
                }
            return {
                "provider": "ollama",
                "model": self.settings.ollama_model,
                "configured": True,
                "connected": False,
                "error": f"Ollama returned HTTP {resp.status_code}",
            }
        except Exception as exc:
            return {
                "provider": "ollama",
                "model": self.settings.ollama_model,
                "configured": True,
                "connected": False,
                "error": str(exc),
            }

    async def check_connection(self) -> Dict[str, Any]:
        if self.settings.llm_provider == "ollama":
            return await self._check_ollama()

        api_key = self.settings.groq_api_key.strip()
        ollama_status = await self._check_ollama()

        if not api_key:
            return {
                "provider": "groq",
                "model": self.settings.groq_model,
                "configured": False,
                "connected": False,
                "ollama_fallback_ready": ollama_status["connected"],
                "ollama_model": self.settings.ollama_model,
                "error": "GROQ_API_KEY is not set in .env (Ollama local fallback ready)."
                if ollama_status["connected"]
                else "GROQ_API_KEY is not set in .env.",
            }

        try:
            client = AsyncGroq(api_key=api_key, timeout=15.0)
            models = await client.models.list()
            available_ids = [m.id for m in getattr(models, "data", [])]
            preferred = self.settings.groq_model
            active_model = (
                preferred
                if preferred in available_ids or not available_ids
                else self.settings.groq_fallback_model
            )
            return {
                "provider": "groq",
                "model": active_model,
                "configured": True,
                "connected": True,
                "available_models_count": len(available_ids),
                "ollama_fallback_ready": ollama_status["connected"],
                "ollama_model": self.settings.ollama_model,
                "error": None,
            }
        except Exception as exc:
            return {
                "provider": "groq",
                "model": self.settings.groq_model,
                "configured": True,
                "connected": False,
                "ollama_fallback_ready": ollama_status["connected"],
                "ollama_model": self.settings.ollama_model,
                "error": str(exc),
            }

    async def _call_ollama(
        self,
        messages: List[Dict[str, str]],
        json_mode: bool = False,
        temperature: float = 0.15,
        max_tokens: int = 1200,
    ) -> tuple[str, str]:
        payload: Dict[str, Any] = {
            "model": self.settings.ollama_model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if json_mode:
            payload["format"] = "json"
        async with httpx.AsyncClient(timeout=90.0) as client:
            resp = await client.post(
                f"{self.settings.ollama_base_url.rstrip('/')}/chat/completions",
                json=payload,
            )
        if resp.status_code != 200:
            raise LLMServiceError(f"Ollama error ({resp.status_code}): {resp.text[:300]}")
        data = resp.json()
        return data["choices"][0]["message"]["content"], f"ollama:{self.settings.ollama_model}"

    async def _chat_completion(
        self,
        messages: List[Dict[str, str]],
        json_mode: bool = False,
        temperature: float = 0.15,
        max_tokens: int = 1200,
    ) -> tuple[str, str]:
        if self.settings.llm_provider == "ollama":
            return await self._call_ollama(messages, json_mode, temperature, max_tokens)

        api_key = self.settings.groq_api_key.strip()
        last_error: Optional[Exception] = None

        if api_key:
            client = AsyncGroq(api_key=api_key, timeout=45.0)
            models_to_try = [self.settings.groq_model]
            if (
                self.settings.groq_fallback_model
                and self.settings.groq_fallback_model != self.settings.groq_model
            ):
                models_to_try.append(self.settings.groq_fallback_model)

            for model_name in models_to_try:
                try:
                    kwargs: Dict[str, Any] = {
                        "model": model_name,
                        "messages": messages,
                        "temperature": temperature,
                        "max_tokens": max_tokens,
                    }
                    if json_mode:
                        kwargs["response_format"] = {"type": "json_object"}
                    completion = await client.chat.completions.create(**kwargs)
                    content = completion.choices[0].message.content or ""
                    return content, f"groq:{model_name}"
                except Exception as exc:
                    last_error = exc
                    logger.warning("Groq call (%s) failed: %s", model_name, exc)

        # Automatic zero-budget fallback to local Ollama if running
        try:
            return await self._call_ollama(messages, json_mode, temperature, max_tokens)
        except Exception as ollama_exc:
            raise LLMServiceError(
                f"Groq failed ({last_error or 'missing key'}) and Ollama fallback failed ({ollama_exc})."
            ) from ollama_exc

    async def analyze_feedback(
        self,
        feedback: Dict[str, Any],
        recalled_memories: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        recalled_summary = "None yet."
        if recalled_memories:
            lines = []
            for mem in recalled_memories[:6]:
                doc_id = (
                    mem.get("source_feedback_id")
                    or mem.get("document_id")
                    or (mem.get("metadata") or {}).get("feedback_id")
                    or "unknown"
                )
                ts = (mem.get("occurred_start") or mem.get("mentioned_at") or "")[:10]
                lines.append(f"- [{doc_id} | {ts}] {mem.get('text', '')}")
            recalled_summary = "\n".join(lines)

        system_prompt = (
            "You are Insightrix AI, a customer-driven product intelligence analyst. "
            "Classify the customer feedback below using the feedback text and any recalled Hindsight memories "
            "for the same product. Return ONLY a valid JSON object with these exact keys:\n"
            "{\n"
            '  "sentiment": "positive" | "negative" | "neutral",\n'
            '  "feedback_type": "Complaint" | "Feature Request" | "Requirement" | "Suggestion" | "Praise" | "General Feedback",\n'
            '  "topic": "short 2-5 word topic",\n'
            '  "category": "Performance" | "Bug" | "UX/UI" | "Feature Request" | "Requirement" | "Pricing & Billing" | "Support" | "Reliability" | "Security" | "Praise" | "Onboarding",\n'
            '  "product_area": "Dashboard & Analytics" | "Reporting & Exports" | "Ticketing & Inbox" | "Automations" | "Integrations & API" | "Billing & Account" | "Mobile App" | "Authentication & SSO" | "Other",\n'
            '  "main_point": "concise 1-sentence customer problem or praise",\n'
            '  "possible_root_cause": "evidence-based technical or product root cause, or N/A if praise",\n'
            '  "severity": "critical" | "high" | "medium" | "low",\n'
            '  "priority": "critical" | "high" | "medium" | "low",\n'
            '  "customer_impact": "concise 1-sentence description of how this impacts customer workflow",\n'
            '  "requested_improvement": "what improvement or capability the customer is asking for (or None)",\n'
            '  "suggested_action": "actionable engineering or product next step"\n'
            "}\n"
            "Never invent numbers, customer counts, or facts not present in the feedback."
        )

        user_prompt = (
            f"Feedback ID: {feedback.get('id')}\n"
            f"Company: {feedback.get('company_name') or 'CloudDesk Corp'}\n"
            f"Product: {feedback.get('product_name') or 'Unassigned'}\n"
            f"Date: {feedback.get('created_at')}\n"
            f"Source Channel: {feedback.get('channel')}\n"
            f"Customer: {feedback.get('customer_name')} ({feedback.get('company') or 'N/A'})\n"
            f"Rating: {feedback.get('rating') if feedback.get('rating') is not None else 'N/A'}\n"
            f"Feedback Text:\n{feedback.get('feedback_text')}\n\n"
            f"Recalled Historical Hindsight Memories (Same Product):\n{recalled_summary}"
        )

        raw, provider_used = await self._chat_completion(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            json_mode=True,
            temperature=0.1,
            max_tokens=1600,
        )
        parsed = _extract_json_object(raw)

        sentiment = str(parsed.get("sentiment", "neutral")).lower().strip()
        if sentiment not in ALLOWED_SENTIMENTS:
            sentiment = "neutral"

        severity = str(parsed.get("severity", "medium")).lower().strip()
        if severity not in ALLOWED_SEVERITIES:
            severity = "medium"

        priority = str(parsed.get("priority", severity)).lower().strip()
        if priority not in ALLOWED_SEVERITIES:
            priority = severity

        fb_type = str(parsed.get("feedback_type", "General Feedback")).strip()
        if fb_type not in ALLOWED_TYPES:
            fb_type = "Complaint" if sentiment == "negative" else ("Praise" if sentiment == "positive" else "General Feedback")

        return {
            "sentiment": sentiment,
            "feedback_type": fb_type,
            "topic": str(parsed.get("topic") or "General Feedback")[:120],
            "category": str(parsed.get("category") or "Support")[:80],
            "product_area": str(parsed.get("product_area") or "Other")[:80],
            "main_point": str(parsed.get("main_point") or feedback.get("feedback_text", "")[:160])[:500],
            "possible_root_cause": str(parsed.get("possible_root_cause") or "Requires investigation")[:500],
            "severity": severity,
            "priority": priority,
            "customer_impact": str(parsed.get("customer_impact") or "Workflow friction reported by customer")[:400],
            "requested_improvement": str(parsed.get("requested_improvement") or "None explicitly stated")[:400],
            "suggested_action": str(parsed.get("suggested_action") or "Review with product team")[:500],
            "analysis_provider": provider_used,
        }

    async def synthesize_chat_answer(
        self,
        question: str,
        scope_label: str,
        reflection_text: str,
        recalled_memories: List[Dict[str, Any]],
        cited_feedback_records: List[Dict[str, Any]],
        metrics_context: Dict[str, Any],
        recommendations_context: Optional[List[Dict[str, Any]]] = None,
    ) -> str:
        evidence_lines = []
        for rec in cited_feedback_records[:16]:
            evidence_lines.append(
                f"- [{rec['id']}] ({rec['created_at'][:10]}, product={rec.get('product_name')}, "
                f"type={rec.get('feedback_type')}, sentiment={rec.get('sentiment')}, severity={rec.get('severity')}): "
                f"{rec['feedback_text']}"
            )
        recall_lines = []
        for mem in recalled_memories[:10]:
            doc_id = mem.get("source_feedback_id") or mem.get("document_id") or "memory"
            recall_lines.append(f"- ({doc_id} | {mem.get('type', 'fact')}): {mem.get('text', '')}")

        rec_lines = []
        for r in (recommendations_context or [])[:8]:
            rec_lines.append(
                f"- [{r['id']}] ({r['product_name']}, {r['priority']}, status={r['status']}): "
                f"{r['title']} (supported by {r['supporting_count']} records: {', '.join(r.get('supporting_feedback_ids', [])[:5])})"
            )

        system_prompt = (
            "You are Insightrix AI, an evidence-strict Customer Feedback Intelligence Assistant. "
            "Answer the user's question using ONLY the SQLite exact metrics, Hindsight Reflection, "
            "Hindsight Recalled Memories, Tracked Recommendations/Decisions, and Cited Feedback Records below.\n"
            "Strict Rules:\n"
            "1. Clearly separate **Factual Findings** (exact counts, dates, product names, and [FEEDBACK_ID] citations) "
            "from **AI Recommendations** (prioritized suggestions clearly marked as AI-inferred).\n"
            "2. Never invent statistics, revenue, customer counts, or feedback IDs not present in the context.\n"
            "3. Never claim a fix caused an improvement without sufficient before/after evidence; distinguish correlation from causation.\n"
            "4. If evidence for a product or timeframe is insufficient, state that explicitly."
        )

        user_prompt = (
            f"Scope: {scope_label}\n"
            f"User Question: {question}\n\n"
            f"Exact SQLite Metrics:\n{json.dumps(metrics_context, indent=2)}\n\n"
            f"Active Recommendations:\n{chr(10).join(rec_lines) if rec_lines else 'None'}\n\n"
            f"Hindsight Reflect Output:\n{reflection_text}\n\n"
            f"Hindsight Recalled Memories:\n{chr(10).join(recall_lines) if recall_lines else 'None'}\n\n"
            f"Referenced Feedback Records:\n{chr(10).join(evidence_lines) if evidence_lines else 'None'}"
        )

        content, _ = await self._chat_completion(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            json_mode=False,
            temperature=0.15,
            max_tokens=1100,
        )
        return content.strip()
