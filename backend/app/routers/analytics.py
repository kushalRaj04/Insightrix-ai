from collections import Counter, defaultdict
from typing import Any, List, Optional
from fastapi import APIRouter, HTTPException, Query

from ..database import (
    get_connection,
    row_to_decision_dict,
    row_to_feedback_dict,
    row_to_recommendation_dict,
)
from ..services.hindsight_service import HindsightService, HindsightUnavailableError

router = APIRouter(prefix="/api/analytics", tags=["Analytics & Product Intelligence"])


def _query_filtered_records(
    company_name: Optional[str] = None,
    product_name: Optional[str] = None,
    sentiment: Optional[str] = None,
    category: Optional[str] = None,
    channel: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
) -> List[dict]:
    clauses: List[str] = []
    params: List[Any] = []
    if company_name and company_name != "all":
        clauses.append("company_name = ?")
        params.append(company_name)
    if product_name and product_name != "all":
        clauses.append("product_name = ?")
        params.append(product_name)
    if sentiment and sentiment != "all":
        clauses.append("sentiment = ?")
        params.append(sentiment)
    if category and category != "all":
        clauses.append("category = ?")
        params.append(category)
    if channel and channel != "all":
        clauses.append("channel = ?")
        params.append(channel)
    if date_from:
        clauses.append("substr(created_at, 1, 10) >= ?")
        params.append(date_from[:10])
    if date_to:
        clauses.append("substr(created_at, 1, 10) <= ?")
        params.append(date_to[:10])

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection() as conn:
        rows = conn.execute(
            f"SELECT * FROM feedback_records {where} ORDER BY created_at ASC", params
        ).fetchall()
    return [row_to_feedback_dict(r) for r in rows]


@router.get("/overview")
async def analytics_overview(
    company_name: Optional[str] = Query(default=None),
    product_name: Optional[str] = Query(default=None),
    sentiment: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    channel: Optional[str] = Query(default=None),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
):
    records = _query_filtered_records(
        company_name=company_name,
        product_name=product_name,
        sentiment=sentiment,
        category=category,
        channel=channel,
        date_from=date_from,
        date_to=date_to,
    )

    with get_connection() as conn:
        dec_count = conn.execute("SELECT COUNT(*) AS c FROM decisions").fetchone()["c"]
        rec_rows = conn.execute(
            "SELECT * FROM recommendations ORDER BY supporting_count DESC LIMIT 8"
        ).fetchall()
    recs_preview = [row_to_recommendation_dict(r) for r in rec_rows]

    total = len(records)
    pos = sum(1 for r in records if r.get("sentiment") == "positive")
    neg = sum(1 for r in records if r.get("sentiment") == "negative")
    neu = sum(1 for r in records if r.get("sentiment") == "neutral")
    pending = sum(1 for r in records if r.get("sentiment") not in {"positive", "negative", "neutral"})
    retained = sum(1 for r in records if r.get("memory_status") == "retained")

    ratings = [r["rating"] for r in records if r.get("rating") is not None]
    avg_rating = round(sum(ratings) / len(ratings), 2) if ratings else None

    monthly: dict[str, dict] = defaultdict(
        lambda: {"month": "", "positive": 0, "negative": 0, "neutral": 0, "total": 0, "ratings": []}
    )
    area_map: dict[str, dict] = defaultdict(
        lambda: {"product_area": "", "positive": 0, "negative": 0, "neutral": 0, "total": 0}
    )
    product_map: dict[str, dict] = defaultdict(
        lambda: {"product_name": "", "positive": 0, "negative": 0, "neutral": 0, "total": 0}
    )
    complaint_map: dict[str, dict] = defaultdict(
        lambda: {"topic": "", "product_name": "", "count": 0, "sample_ids": [], "severity": "medium"}
    )
    feature_req_map: dict[str, dict] = defaultdict(
        lambda: {"topic": "", "product_name": "", "count": 0, "sample_ids": [], "requested_improvement": ""}
    )
    req_map: dict[str, dict] = defaultdict(
        lambda: {"topic": "", "product_name": "", "count": 0, "sample_ids": []}
    )
    cross_product_topics: dict[str, dict] = defaultdict(
        lambda: {"products": set(), "mentions": 0, "kind": "area"}
    )
    channel_map: dict[str, int] = defaultdict(int)
    priority_map: dict[str, int] = defaultdict(int)

    for r in records:
        month = (r.get("created_at") or "")[:7] or "unknown"
        s = r.get("sentiment") or "neutral"
        m_b = monthly[month]
        m_b["month"] = month
        m_b["total"] += 1
        if s in ("positive", "negative", "neutral"):
            m_b[s] += 1
        if r.get("rating") is not None:
            m_b["ratings"].append(r["rating"])

        area = r.get("product_area") or "Unclassified"
        a_b = area_map[area]
        a_b["product_area"] = area
        a_b["total"] += 1
        if s in ("positive", "negative", "neutral"):
            a_b[s] += 1

        p_name = r.get("product_name") or "Unassigned"
        p_b = product_map[p_name]
        p_b["product_name"] = p_name
        p_b["total"] += 1
        if s in ("positive", "negative", "neutral"):
            p_b[s] += 1

        topic = r.get("topic") or "Pending Analysis"
        fb_type = r.get("feedback_type") or ""
        if s == "negative" or fb_type == "Complaint":
            c_key = f"{p_name}::{topic}"
            cb = complaint_map[c_key]
            cb["topic"] = topic
            cb["product_name"] = p_name
            cb["count"] += 1
            if (r.get("severity") or r.get("priority")) == "critical":
                cb["severity"] = "critical"
            elif cb["severity"] != "critical" and (r.get("severity") or r.get("priority")) == "high":
                cb["severity"] = "high"
            if len(cb["sample_ids"]) < 5:
                cb["sample_ids"].append(r["id"])
            cross_product_topics[area]["products"].add(p_name)
            cross_product_topics[area]["mentions"] += 1
        cat = r.get("category") or ""
        if cat and cat not in ("Praise", "General") and (s != "positive" or fb_type in ("Feature Request", "Requirement", "Suggestion")):
            cat_key = f"Category: {cat}"
            cross_product_topics[cat_key]["products"].add(p_name)
            cross_product_topics[cat_key]["mentions"] += 1
            cross_product_topics[cat_key]["kind"] = "category"

        if fb_type in ("Feature Request", "Suggestion") or r.get("category") == "Feature Request":
            f_key = f"{p_name}::{topic}"
            fb = feature_req_map[f_key]
            fb["topic"] = topic
            fb["product_name"] = p_name
            fb["count"] += 1
            fb["requested_improvement"] = r.get("requested_improvement") or topic
            if len(fb["sample_ids"]) < 5:
                fb["sample_ids"].append(r["id"])

        if fb_type == "Requirement":
            r_key = f"{p_name}::{topic}"
            rb = req_map[r_key]
            rb["topic"] = topic
            rb["product_name"] = p_name
            rb["count"] += 1
            if len(rb["sample_ids"]) < 5:
                rb["sample_ids"].append(r["id"])

        channel_map[r.get("channel") or "other"] += 1
        priority_map[r.get("priority") or "medium"] += 1

    trend_series = []
    for month in sorted(monthly.keys()):
        b = monthly[month]
        sat_score = round((b["positive"] / b["total"]) * 100, 1) if b["total"] else 0.0
        avg_m = round(sum(b["ratings"]) / len(b["ratings"]), 2) if b["ratings"] else None
        trend_series.append(
            {
                "month": month,
                "positive": b["positive"],
                "negative": b["negative"],
                "neutral": b["neutral"],
                "total": b["total"],
                "satisfaction_pct": sat_score,
                "avg_rating": avg_m,
            }
        )

    product_breakdown = sorted(
        product_map.values(), key=lambda x: (x["negative"], x["total"]), reverse=True
    )
    common_complaints = sorted(
        complaint_map.values(), key=lambda x: x["count"], reverse=True
    )[:10]
    requested_features = sorted(
        feature_req_map.values(), key=lambda x: x["count"], reverse=True
    )[:8]
    recurring_requirements = sorted(
        req_map.values(), key=lambda x: x["count"], reverse=True
    )[:8]
    cross_product_issues = sorted(
        [
            {
                "area": area,
                "kind": info["kind"],
                "products": sorted(info["products"]),
                "product_count": len(info["products"]),
                "mention_count": info["mentions"],
            }
            for area, info in cross_product_topics.items()
            if len(info["products"]) >= 2
        ],
        key=lambda x: (x["product_count"], x["mention_count"]),
        reverse=True,
    )

    severe_problems = [
        {
            "id": r["id"],
            "created_at": r["created_at"],
            "product_name": r.get("product_name"),
            "customer_name": r["customer_name"],
            "company": r["company"],
            "product_area": r.get("product_area"),
            "topic": r.get("topic"),
            "severity": r.get("severity") or r.get("priority"),
            "priority": r.get("priority"),
            "main_point": r.get("main_point") or r["feedback_text"][:140],
            "memory_status": r.get("memory_status"),
        }
        for r in reversed(records)
        if (r.get("severity") or r.get("priority")) in ("critical", "high")
        and r.get("sentiment") == "negative"
    ][:10]

    # Emerging themes in most recent month present in dataset
    latest_month = sorted(monthly.keys())[-1] if monthly else None
    emerging = []
    if latest_month:
        latest_topics = Counter(
            r.get("topic")
            for r in records
            if (r.get("created_at") or "")[:7] == latest_month and r.get("topic")
        )
        emerging = [
            {"topic": t, "count": c, "month": latest_month}
            for t, c in latest_topics.most_common(6)
        ]

    return {
        "kpis": {
            "total_feedback": total,
            "positive": pos,
            "negative": neg,
            "neutral": neu,
            "pending_analysis": pending,
            "retained_in_hindsight": retained,
            "avg_rating": avg_rating,
            "decisions_tracked": int(dec_count),
            "products_count": len(product_breakdown),
            "positive_pct": round((pos / total) * 100, 1) if total else 0.0,
            "negative_pct": round((neg / total) * 100, 1) if total else 0.0,
        },
        "sentiment_distribution": [
            {"name": "Positive", "value": pos, "color": "#10b981"},
            {"name": "Negative", "value": neg, "color": "#ef4444"},
            {"name": "Neutral", "value": neu, "color": "#64748b"},
        ],
        "monthly_trends": trend_series,
        "products_breakdown": product_breakdown,
        "product_areas": sorted(area_map.values(), key=lambda x: x["total"], reverse=True),
        "common_complaints": common_complaints,
        "requested_features": requested_features,
        "recurring_requirements": recurring_requirements,
        "emerging_themes": emerging,
        "cross_product_issues": cross_product_issues,
        "high_priority_problems": severe_problems,
        "recommendations_preview": recs_preview,
        "channels": [{"channel": k, "count": v} for k, v in channel_map.items()],
        "priorities": [{"priority": k, "count": v} for k, v in priority_map.items()],
    }


@router.get("/product/{product_name}")
async def product_dashboard(product_name: str, company_name: Optional[str] = Query(default=None)):
    """Dedicated individual product intelligence dashboard strictly isolated to product_name."""
    records = _query_filtered_records(company_name=company_name, product_name=product_name)
    total = len(records)
    pos = sum(1 for r in records if r.get("sentiment") == "positive")
    neg = sum(1 for r in records if r.get("sentiment") == "negative")
    neu = sum(1 for r in records if r.get("sentiment") == "neutral")
    ratings = [r["rating"] for r in records if r.get("rating") is not None]
    avg_rating = round(sum(ratings) / len(ratings), 2) if ratings else None

    monthly: dict[str, dict] = defaultdict(
        lambda: {"month": "", "positive": 0, "negative": 0, "neutral": 0, "total": 0}
    )
    strengths_c: Counter = Counter()
    weaknesses_c: Counter = Counter()
    complaints = []
    feature_requests = []
    requirements = []
    topic_c: Counter = Counter()
    channel_c: Counter = Counter()
    area_map: dict[str, dict] = defaultdict(
        lambda: {"product_area": "", "positive": 0, "negative": 0, "neutral": 0, "total": 0}
    )

    for r in records:
        month = (r.get("created_at") or "")[:7] or "unknown"
        s = r.get("sentiment") or "neutral"
        monthly[month]["month"] = month
        monthly[month]["total"] += 1
        if s in ("positive", "negative", "neutral"):
            monthly[month][s] += 1

        area = r.get("product_area") or "General"
        area_map[area]["product_area"] = area
        area_map[area]["total"] += 1
        if s in ("positive", "negative", "neutral"):
            area_map[area][s] += 1
        channel_c[r.get("channel") or "other"] += 1

        topic = r.get("topic") or "General"
        topic_c[topic] += 1
        fb_type = r.get("feedback_type") or ""

        if s == "positive":
            strengths_c[topic] += 1
        elif s == "negative":
            weaknesses_c[topic] += 1
            complaints.append(r)

        if fb_type in ("Feature Request", "Suggestion") or r.get("category") == "Feature Request":
            feature_requests.append(r)
        if fb_type == "Requirement":
            requirements.append(r)

    with get_connection() as conn:
        decs = [
            row_to_decision_dict(d)
            for d in conn.execute(
                "SELECT * FROM decisions WHERE product_name = ? ORDER BY decision_date DESC",
                (product_name,),
            ).fetchall()
        ]
        recs = [
            row_to_recommendation_dict(rc)
            for rc in conn.execute(
                "SELECT * FROM recommendations WHERE product_name = ? ORDER BY supporting_count DESC",
                (product_name,),
            ).fetchall()
        ]

    # Unresolved problems: negative complaints without a Completed decision after them, or continuing after decision
    latest_completed = next(
        (d for d in decs if d["status"] in ("Completed", "verified", "shipped")), None
    )
    unresolved = []
    if latest_completed:
        cutoff = latest_completed["decision_date"][:10]
        unresolved = [
            c
            for c in complaints
            if (c.get("created_at") or "")[:10] >= cutoff
            or c.get("product_area") != latest_completed.get("product_area")
        ]
    else:
        unresolved = complaints

    return {
        "product_name": product_name,
        "kpis": {
            "total_feedback": total,
            "positive": pos,
            "negative": neg,
            "neutral": neu,
            "positive_pct": round((pos / total) * 100, 1) if total else 0.0,
            "negative_pct": round((neg / total) * 100, 1) if total else 0.0,
            "avg_rating": avg_rating,
        },
        "sentiment_distribution": [
            {"name": "Positive", "value": pos, "color": "#10b981"},
            {"name": "Negative", "value": neg, "color": "#ef4444"},
            {"name": "Neutral", "value": neu, "color": "#64748b"},
        ],
        "monthly_trends": [monthly[m] for m in sorted(monthly.keys())],
        "strengths": [{"topic": t, "count": c} for t, c in strengths_c.most_common(6)],
        "weaknesses": [{"topic": t, "count": c} for t, c in weaknesses_c.most_common(6)],
        "frequently_mentioned_topics": [{"topic": t, "count": c} for t, c in topic_c.most_common(8)],
        "area_breakdown": sorted(area_map.values(), key=lambda x: x["total"], reverse=True),
        "channel_breakdown": [{"channel": ch, "count": c} for ch, c in channel_c.most_common()],
        "recurring_complaints": complaints[:15],
        "feature_requests": feature_requests[:15],
        "customer_requirements": requirements[:15],
        "unresolved_problems": unresolved[:12],
        "decisions": decs,
        "recommendations": recs,
    }


@router.get("/issues")
async def issue_clusters(
    product_name: Optional[str] = Query(default=None),
    company_name: Optional[str] = Query(default=None),
):
    """Groups recurring complaints across customers and months (optionally scoped to one product)."""
    records = _query_filtered_records(
        company_name=company_name, product_name=product_name, sentiment="negative"
    )
    clusters: dict[str, dict] = defaultdict(
        lambda: {
            "product_name": "",
            "product_area": "",
            "category": "",
            "count": 0,
            "months": set(),
            "customers": set(),
            "root_causes": set(),
            "timeline": [],
            "feedback_ids": [],
        }
    )

    for r in records:
        p_name = r.get("product_name") or "Unassigned"
        area = r.get("product_area") or "Other"
        cat = r.get("category") or "General"
        key = f"{p_name}::{area}::{cat}"
        c = clusters[key]
        c["product_name"] = p_name
        c["product_area"] = area
        c["category"] = cat
        c["count"] += 1
        c["months"].add((r.get("created_at") or "")[:7])
        if r.get("company"):
            c["customers"].add(r["company"])
        elif r.get("customer_name"):
            c["customers"].add(r["customer_name"])
        if r.get("possible_root_cause") and not r["possible_root_cause"].startswith("N/A"):
            c["root_causes"].add(r["possible_root_cause"])
        c["feedback_ids"].append(r["id"])
        if len(c["timeline"]) < 8:
            c["timeline"].append(
                {
                    "id": r["id"],
                    "date": (r.get("created_at") or "")[:10],
                    "customer": r.get("company") or r.get("customer_name"),
                    "topic": r.get("topic"),
                    "priority": r.get("priority"),
                    "snippet": r["feedback_text"][:180],
                }
            )

    output = [
        {
            "product_name": c["product_name"],
            "product_area": c["product_area"],
            "category": c["category"],
            "complaint_count": c["count"],
            "months_affected": sorted(c["months"]),
            "customers_affected_count": len(c["customers"]),
            "hypothesized_root_causes": list(c["root_causes"])[:4],
            "feedback_ids": c["feedback_ids"],
            "timeline": c["timeline"],
        }
        for c in clusters.values()
    ]
    output.sort(key=lambda x: x["complaint_count"], reverse=True)
    return {"clusters": output}


@router.post("/issues/reflect")
async def reflect_recurring_issues(
    product_area: str = Query(default="Dashboard & Analytics"),
    product_name: Optional[str] = Query(default=None),
):
    hindsight = HindsightService()
    scope_desc = f"product '{product_name}'" if product_name and product_name != "all" else "the company"
    query = (
        f"Across all retained customer feedback memories for {scope_desc} in '{product_area}', "
        "connect complaints reported across different months and customers. "
        "Identify recurring patterns, evolving symptoms, unresolved requirements, "
        "and cite supporting feedback IDs."
    )
    try:
        res = await hindsight.reflect_memories(
            query=query,
            budget="low",
            product_name=product_name,
        )
        return {
            "product_name": product_name or "all",
            "product_area": product_area,
            "reflection": res["text"],
            "based_on": res.get("based_on", []),
            "cited_feedback_ids": res.get("source_feedback_ids", []),
            "latency_ms": res.get("latency_ms"),
        }
    except HindsightUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
