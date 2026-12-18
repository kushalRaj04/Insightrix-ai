"""Generate realistic multi-product synthetic CloudDesk Corp customer feedback CSVs (DEMO DATA)."""

import csv
import random
from datetime import datetime, timedelta
from pathlib import Path

random.seed(42)

DATA_DIR = Path(__file__).resolve().parent

COMPANIES = [
    "Northstar Logistics", "FinPulse Corp", "BrightWave Retail", "MedCore Health",
    "Harborline Tech", "SummitPeak SaaS", "Veridian Systems", "Cobalt Labs",
    "Redwood Analytics", "Silverline Media", "Apex Freight", "BlueOak Financial",
    "Kestrel Security", "OrbitCloud Inc", "Beacon Health", "Atlas Supply",
]

FIRST_NAMES = [
    "Maya", "Liam", "Priya", "Noah", "Elena", "Marcus", "Sofia", "Daniel",
    "Aisha", "Ethan", "Chloe", "Lucas", "Nadia", "Oliver", "Hannah", "Raj",
]
LAST_NAMES = [
    "Patel", "Chen", "Rodriguez", "Kim", "Walker", "Nair", "Thompson", "Singh",
    "Morales", "Bennett", "Gupta", "Brooks", "Alvarez", "Foster", "Sharma", "Hayes",
]


def make_customer(idx: int) -> tuple[str, str, str]:
    first = FIRST_NAMES[idx % len(FIRST_NAMES)]
    last = LAST_NAMES[(idx * 3 + 5) % len(LAST_NAMES)]
    company = COMPANIES[(idx * 7 + 2) % len(COMPANIES)]
    slug = company.lower().replace(" ", "")
    email = f"{first.lower()}.{last.lower()}@{slug}.example.com"
    return f"{first} {last}", email, company


# Tuple format:
# (d_start, d_end, product_name, channel, rating, area, category, fb_type, severity,
#  topic, text, root_cause, impact, req_imp, action)
PRE_UPDATE_TEMPLATES = [
    # --- CloudDesk Analytics: Jan slow dashboard -> Feb report timeouts -> Mar browser freeze ---
    ("2026-01-05", "2026-01-31", "CloudDesk Analytics", "support_ticket", 2, "Dashboard & Analytics", "Performance", "Complaint", "high",
     "Slow Dashboard Loading",
     "The main CloudDesk Analytics overview dashboard takes nearly 18 seconds to load every morning when our team logs in.",
     "Unindexed workspace summary queries running synchronously on dashboard mount",
     "Delays morning triage for operations leads",
     "Load overview dashboard in under 3 seconds",
     "Add query indexing and cache workspace KPIs"),
    ("2026-01-12", "2026-01-31", "CloudDesk Analytics", "email", 2, "Dashboard & Analytics", "Performance", "Complaint", "high",
     "Date Filter Latency",
     "Switching date ranges on CloudDesk Analytics hangs with a loading spinner for 15-20 seconds.",
     "Full table scans on date-range filter change without materialized aggregates",
     "Slows interactive executive reporting",
     "Faster date-range switching without spinner stalls",
     "Pre-aggregate daily metrics and debounce filter updates"),
    ("2026-02-02", "2026-02-27", "CloudDesk Analytics", "support_ticket", 2, "Reporting & Exports", "Performance", "Complaint", "critical",
     "Slow Report Generation",
     "Weekly SLA reports in CloudDesk Analytics take over 45 seconds to load before timing out with a 504 error.",
     "Synchronous report rendering holding HTTP worker connections open",
     "Blocks weekly SLA compliance reporting",
     "Reliable async report generation without 504 timeouts",
     "Move heavy report exports to background async jobs with caching"),
    ("2026-02-14", "2026-02-28", "CloudDesk Analytics", "survey", 2, "Reporting & Exports", "Performance", "Complaint", "high",
     "Export Delays",
     "Exporting monthly resolution metrics from CloudDesk Analytics takes minutes and produces incomplete CSVs.",
     "Memory-heavy synchronous export pipeline without streaming",
     "Prevents finance and ops teams from extracting monthly metrics",
     "Complete streaming CSV exports",
     "Stream CSV exports and optimize report SQL"),
    ("2026-03-02", "2026-03-30", "CloudDesk Analytics", "support_ticket", 1, "Dashboard & Analytics", "Performance", "Complaint", "critical",
     "Analytics UI Freezing",
     "CloudDesk Analytics completely freezes our browser tab whenever we open the 90-day trend view.",
     "Unbounded DOM chart points and client-side re-renders freezing main thread",
     "Makes multi-month trend analysis unusable",
     "Smooth non-freezing 90-day chart rendering",
     "Virtualize analytics charts and downsample multi-month series server-side"),
    ("2026-03-14", "2026-03-31", "CloudDesk Analytics", "review", 1, "Dashboard & Analytics", "Performance", "Complaint", "critical",
     "Escalating Analytics Slowdown",
     "CloudDesk Analytics degraded every month in Q1: slow dashboards in Jan, report timeouts in Feb, and full browser freezes in March.",
     "Compounding query latency and unvirtualized frontend rendering as ticket volume grows",
     "Causes repeated tab crashes during Q1 reviews",
     "End-to-end backend caching and chart virtualization",
     "Ship materialized rollups, KPI cache, and virtualized charts"),

    # --- CloudDesk Helpdesk: strong core inbox + feature requests ---
    ("2026-01-08", "2026-03-29", "CloudDesk Helpdesk", "review", 5, "Ticketing & Inbox", "Praise", "Praise", "low",
     "Fast Ticket Routing",
     "Our support agents love CloudDesk Helpdesk keyboard shortcuts and agent collision detection—super responsive.",
     "N/A - Positive feedback",
     "Speeds up daily tier-1 ticket handling",
     "None explicitly stated",
     "Maintain inbox keyboard UX"),
    ("2026-01-16", "2026-03-27", "CloudDesk Helpdesk", "feature_request", 3, "Ticketing & Inbox", "Feature Request", "Feature Request", "medium",
     "Bulk Ticket Export",
     "We need a bulk ticket thread export option in CloudDesk Helpdesk so compliance teams can archive closed cases.",
     "Helpdesk currently supports single-ticket print/export only",
     "Manual one-by-one exports waste hours during audits",
     "Add bulk filtered ticket export (CSV/JSON)",
     "Design bulk ticket archive exporter"),
    ("2026-02-05", "2026-03-28", "CloudDesk Helpdesk", "survey", 3, "Automations", "Feature Request", "Requirement", "high",
     "Conditional SLA Escalation",
     "Enterprise compliance requires multi-tier SLA escalation rules per VIP customer segment inside CloudDesk Helpdesk.",
     "Current automation rules support single global SLA threshold only",
     "Risks SLA misses on custom enterprise contracts",
     "Support tiered SLA rules by customer segment",
     "Add segmented SLA policy builder"),
    ("2026-02-20", "2026-03-26", "CloudDesk Helpdesk", "support_ticket", 2, "Authentication & SSO", "Bug", "Complaint", "high",
     "SAML Session Timeout",
     "Okta SAML login to CloudDesk Helpdesk occasionally redirects agents to a blank 403 page overnight.",
     "Stale CSRF state token after overnight IdP session expiry",
     "Locks agents out at start of morning shift",
     "Graceful SAML re-authentication without 403 errors",
     "Refresh CSRF/auth state cleanly on expired SAML callbacks"),

    # --- CloudDesk Billing: proration clarity + CSV billing export ---
    ("2026-01-22", "2026-03-27", "CloudDesk Billing", "email", 2, "Billing & Account", "Pricing & Billing", "Requirement", "high",
     "Itemized Seat Proration",
     "Mid-month seat upgrades in CloudDesk Billing show confusing proration totals without a per-seat day-count breakdown.",
     "Invoice PDF template omits line-item day counts for prorated seats",
     "Creates finance approval delays every billing cycle",
     "Show itemized per-seat proration dates and math on invoices",
     "Update CloudDesk Billing invoice generator with itemized proration lines"),
    ("2026-02-11", "2026-03-29", "CloudDesk Billing", "feature_request", 3, "Billing & Account", "Feature Request", "Feature Request", "medium",
     "CSV Billing History Export",
     "CloudDesk Billing should offer a one-click CSV download of monthly seat changes and invoice history.",
     "Billing portal currently provides PDFs only",
     "Finance teams must manually re-key invoice totals into ERP",
     "One-click CSV export of billing ledger",
     "Add CSV export endpoint to CloudDesk Billing"),
    ("2026-03-05", "2026-03-28", "CloudDesk Billing", "survey", 3, "Integrations & API", "Feature Request", "Suggestion", "medium",
     "Billing Webhook Retries",
     "Would love configurable webhook retry backoff in CloudDesk Billing when our accounting ERP is under maintenance.",
     "Webhook retry schedule is hardcoded without admin controls",
     "Missed invoice sync events require manual reconciliation",
     "Configurable webhook retry backoff settings",
     "Expose webhook retry configuration in Billing settings"),

    # --- CloudDesk Mobile: push delay + PDF preview + offline drafts ---
    ("2026-01-19", "2026-03-28", "CloudDesk Mobile", "support_ticket", 2, "Mobile App", "Reliability", "Complaint", "high",
     "Delayed Push Notifications",
     "CloudDesk Mobile iOS push notifications for urgent tickets arrive 10-15 minutes late compared to the web inbox.",
     "Background polling interval on APNs worker queue",
     "On-call agents miss urgent SLA alerts when away from desk",
     "Real-time push notifications under 5 seconds",
     "Move urgent ticket alerts to real-time event-driven APNs queue"),
    ("2026-02-17", "2026-03-30", "CloudDesk Mobile", "review", 2, "Mobile App", "Bug", "Complaint", "high",
     "Broken PDF Attachment Preview",
     "PDF attachments in CloudDesk Mobile Android app fail to render inline and force a manual download every time.",
     "Android WebView MIME handler regression",
     "Slows field agent ticket resolution on mobile",
     "Working inline PDF viewer inside Android app",
     "Fix Android inline PDF preview handler"),
    ("2026-03-09", "2026-03-30", "CloudDesk Mobile", "feature_request", 3, "Mobile App", "Feature Request", "Feature Request", "medium",
     "Offline Reply Drafts",
     "Please add offline reply draft syncing to CloudDesk Mobile for agents working on trains or flights.",
     "Mobile composer requires live WebSocket connection",
     "Draft replies are lost when cellular signal drops",
     "Local offline draft persistence with auto-sync",
     "Implement local SQLite draft cache in CloudDesk Mobile"),

    # --- Unassigned (ambiguous product mapping) ---
    ("2026-02-07", "2026-03-25", "Unassigned", "email", 3, "Onboarding", "Support", "Suggestion", "low",
     "Unified Admin Onboarding",
     "Overall CloudDesk suite is helpful, though initial workspace permissions onboarding docs could include a clearer checklist.",
     "Admin onboarding guide spans multiple help articles",
     "Slower initial team rollout",
     "Single unified workspace setup checklist",
     "Consolidate admin onboarding documentation"),
]

POST_UPDATE_TEMPLATES = [
    # --- CloudDesk Analytics post April 1 DEC-001 optimization ---
    ("2026-04-02", "2026-04-28", "CloudDesk Analytics", "review", 5, "Dashboard & Analytics", "Praise", "Praise", "low",
     "Fast Dashboard Loading",
     "Whatever CloudDesk shipped on April 1 worked—our CloudDesk Analytics overview dashboard now loads in under 2 seconds!",
     "N/A - Positive feedback",
     "Restores fast daily analytics reviews",
     "Maintain sub-2s dashboard load times",
     "Monitor p95 dashboard latency"),
    ("2026-04-04", "2026-04-27", "CloudDesk Analytics", "support_ticket", 5, "Dashboard & Analytics", "Praise", "Praise", "low",
     "Smooth 90-Day Analytics",
     "The 90-day trend view in CloudDesk Analytics no longer freezes our browser. Filter switches feel instant now.",
     "N/A - Positive feedback",
     "Eliminates browser tab crashes",
     "Maintain virtualized chart performance",
     "Track frontend memory usage on large accounts"),
    ("2026-04-08", "2026-04-28", "CloudDesk Analytics", "survey", 5, "Reporting & Exports", "Praise", "Praise", "low",
     "Reliable Weekly Reports",
     "Weekly SLA reports in CloudDesk Analytics that timed out in February now finish in seconds.",
     "N/A - Positive feedback",
     "Restores automated weekly reporting",
     "Continue monitoring async report jobs",
     "Keep tracking report completion latency"),
    # Remaining edge case in Analytics
    ("2026-04-14", "2026-04-26", "CloudDesk Analytics", "support_ticket", 2, "Reporting & Exports", "Performance", "Complaint", "medium",
     "Annual Raw Audit Export Slow",
     "Daily CloudDesk Analytics dashboards are fast now, though exporting a full 12-month raw audit log (>250k rows) still feels sluggish.",
     "Full-year raw audit export bypasses pre-aggregated dashboard cache",
     "Occasional delay for annual compliance dumps",
     "Async background export for >100k row annual logs",
     "Add queued email-ready export for >100k row annual audits"),

    # --- Other products continue showing unresolved needs ---
    ("2026-04-05", "2026-04-26", "CloudDesk Billing", "email", 2, "Billing & Account", "Pricing & Billing", "Requirement", "high",
     "Itemized Seat Proration",
     "Still waiting on itemized per-seat day-count breakdowns on CloudDesk Billing invoice PDFs for April renewals.",
     "Invoice PDF template still omits prorated day counts",
     "Ongoing finance reconciliation friction",
     "Add itemized proration breakdown on invoice PDFs",
     "Prioritize itemized invoice template update in CloudDesk Billing"),
    ("2026-04-09", "2026-04-28", "CloudDesk Billing", "feature_request", 3, "Billing & Account", "Feature Request", "Feature Request", "medium",
     "CSV Billing History Export",
     "Checking in again—one-click CSV billing ledger export in CloudDesk Billing would save our accounting team hours.",
     "Billing portal still lacks CSV export",
     "Manual spreadsheet entry persists",
     "CSV export button on billing history tab",
     "Build CSV export for CloudDesk Billing"),
    ("2026-04-07", "2026-04-27", "CloudDesk Mobile", "support_ticket", 2, "Mobile App", "Reliability", "Complaint", "high",
     "Delayed Push Notifications",
     "CloudDesk Mobile push notifications for urgent VIP tickets are still arriving 10 minutes late this week.",
     "APNs worker still polling on fixed interval",
     "Delayed urgent mobile incident response",
     "Real-time push notification delivery",
     "Refactor CloudDesk Mobile push pipeline to event-driven queue"),
    ("2026-04-12", "2026-04-28", "CloudDesk Helpdesk", "review", 5, "Ticketing & Inbox", "Praise", "Praise", "low",
     "Great Macro Workflows",
     "Saved reply macros and smart tags in CloudDesk Helpdesk help our tier-1 team close tickets twice as fast.",
     "N/A - Positive feedback",
     "Higher agent productivity",
     "None explicitly stated",
     "Maintain macro speed"),
    ("2026-04-17", "2026-04-28", "CloudDesk Helpdesk", "feature_request", 3, "Ticketing & Inbox", "Feature Request", "Feature Request", "medium",
     "Bulk Ticket Export",
     "Adding bulk closed-ticket export to CloudDesk Helpdesk remains our top feature request for Q2.",
     "Only single-ticket export exists today",
     "Audit preparation remains manual",
     "Bulk filtered ticket export",
     "Schedule bulk ticket export for Q2 roadmap"),
    ("2026-04-20", "2026-04-28", "Unassigned", "survey", 4, "Onboarding", "Praise", "General Feedback", "low",
     "Suite Reliability Note",
     "Overall CloudDesk products feel noticeably faster this month, especially the analytics charts.",
     "N/A - General feedback",
     "Improved general team confidence",
     "Keep sharing product changelog updates",
     "Continue cross-product performance monitoring"),
]


def _rand_date(start_str: str, end_str: str) -> str:
    start = datetime.strptime(start_str, "%Y-%m-%d")
    end = datetime.strptime(end_str, "%Y-%m-%d")
    delta = max(0, (end - start).days)
    d = start + timedelta(days=random.randint(0, delta))
    hour = random.randint(8, 20)
    minute = random.randint(0, 59)
    return d.strftime(f"%Y-%m-%dT{hour:02d}:{minute:02d}:00Z")


def _sentiment_from_rating(rating: int, fb_type: str) -> str:
    if fb_type == "Praise" or rating >= 4:
        return "positive"
    if rating <= 2:
        return "negative"
    return "neutral"


def build_records(templates, start_idx: int, count: int) -> list[dict]:
    records = []
    suffix_options = [
        "",
        " Our operations lead flagged this in our weekly standup.",
        " Affecting roughly 25 support agents on our workspace.",
        " Appreciate any update from the CloudDesk product team.",
        " Happy to share screenshots or logs if helpful.",
        " Thanks for keeping us posted on upcoming improvements.",
    ]
    for i in range(count):
        idx = start_idx + i
        tpl = templates[i % len(templates)]
        (
            d_start, d_end, product_name, channel, rating, area, category,
            fb_type, severity, topic, text, root_cause, impact, req_imp, action,
        ) = tpl
        name, email, company = make_customer(idx)
        created_at = _rand_date(d_start, d_end)
        sentiment = _sentiment_from_rating(rating, fb_type)
        varied_text = text + suffix_options[idx % len(suffix_options)]
        records.append(
            {
                "id": f"CD-{idx:04d}",
                "company_name": "CloudDesk Corp",
                "product_name": product_name,
                "customer_name": name,
                "customer_email": email,
                "company": company,
                "channel": channel,
                "rating": rating,
                "feedback_text": varied_text,
                "created_at": created_at,
                "is_synthetic": "true",
                "sentiment": sentiment,
                "feedback_type": fb_type,
                "topic": topic,
                "category": category,
                "product_area": area,
                "main_point": text,
                "possible_root_cause": root_cause,
                "severity": severity,
                "priority": severity,
                "customer_impact": impact,
                "requested_improvement": req_imp,
                "suggested_action": action,
                "analysis_provider": "clouddesk_synthetic_seed",
            }
        )
    records.sort(key=lambda r: (r["created_at"], r["id"]))
    return records


def write_csv(path: Path, rows: list[dict]) -> None:
    if not rows:
        return
    fieldnames = list(rows[0].keys())
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def main() -> None:
    pre_rows = build_records(PRE_UPDATE_TEMPLATES, 1, 130)
    post_rows = build_records(POST_UPDATE_TEMPLATES, 131, 45)
    pre_path = DATA_DIR / "clouddesk_feedback_pre_update.csv"
    post_path = DATA_DIR / "clouddesk_feedback_post_update.csv"
    write_csv(pre_path, pre_rows)
    write_csv(post_path, post_rows)
    print(f"Generated {len(pre_rows)} multi-product pre-update records -> {pre_path}")
    print(f"Generated {len(post_rows)} multi-product post-update records -> {post_path}")


if __name__ == "__main__":
    main()
