from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class FeedbackCreate(BaseModel):
    id: Optional[str] = Field(default=None, description="Optional source feedback ID")
    company_name: str = Field(default="CloudDesk Corp", max_length=120)
    product_name: str = Field(default="Unassigned", max_length=120)
    customer_name: str = Field(default="Anonymous", max_length=120)
    customer_email: str = Field(default="", max_length=200)
    company: str = Field(default="", max_length=120)
    channel: Literal[
        "review", "support_ticket", "survey", "email", "social", "feature_request", "complaint"
    ] = "support_ticket"
    rating: Optional[int] = Field(default=None, ge=1, le=5)
    feedback_text: str = Field(..., min_length=5, max_length=5000)
    created_at: Optional[str] = Field(default=None, description="ISO 8601 date or timestamp")
    is_synthetic: bool = False
    run_ai: bool = True


class DecisionCreate(BaseModel):
    id: Optional[str] = None
    company_name: str = Field(default="CloudDesk Corp", max_length=120)
    product_name: str = Field(default="CloudDesk Analytics", max_length=120)
    recommendation_id: Optional[str] = None
    title: str = Field(..., min_length=3, max_length=200)
    decision_date: str = Field(..., description="ISO 8601 date (YYYY-MM-DD)")
    related_feedback_ids: List[str] = Field(default_factory=list)
    problem_addressed: str = Field(..., min_length=5, max_length=2000)
    product_area: str = Field(..., min_length=2, max_length=120)
    action_taken: str = Field(..., min_length=5, max_length=2000)
    expected_outcome: str = Field(..., min_length=5, max_length=2000)
    actual_outcome: str = Field(default="", max_length=2000)
    implementation_notes: str = Field(default="", max_length=2000)
    unresolved_requirements: List[str] = Field(default_factory=list)
    status: Literal[
        "Proposed", "Approved", "In Progress", "Completed", "Rejected",
        "planned", "in_progress", "shipped", "verified", "inconclusive"
    ] = "Proposed"


class DecisionUpdate(BaseModel):
    company_name: Optional[str] = None
    product_name: Optional[str] = None
    recommendation_id: Optional[str] = None
    title: Optional[str] = None
    decision_date: Optional[str] = None
    related_feedback_ids: Optional[List[str]] = None
    problem_addressed: Optional[str] = None
    product_area: Optional[str] = None
    action_taken: Optional[str] = None
    expected_outcome: Optional[str] = None
    actual_outcome: Optional[str] = None
    implementation_notes: Optional[str] = None
    unresolved_requirements: Optional[List[str]] = None
    status: Optional[
        Literal[
            "Proposed", "Approved", "In Progress", "Completed", "Rejected",
            "planned", "in_progress", "shipped", "verified", "inconclusive"
        ]
    ] = None


class RecommendationGenerateRequest(BaseModel):
    company_name: str = Field(default="CloudDesk Corp", max_length=120)
    product_name: Optional[str] = Field(default=None, max_length=120)
    use_hindsight: bool = True


class RecommendationStatusUpdate(BaseModel):
    status: Literal[
        "Suggested by AI",
        "Under Review",
        "Approved",
        "In Development",
        "Completed",
        "Rejected",
    ]


class PromoteRecommendationRequest(BaseModel):
    decision_date: Optional[str] = None
    action_taken: Optional[str] = None
    implementation_notes: str = ""
    status: Literal["Proposed", "Approved", "In Progress", "Completed", "Rejected"] = "Approved"


class ChatAskRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=1500)
    session_id: str = Field(default="default", max_length=80)
    company_name: str = Field(default="CloudDesk Corp", max_length=120)
    product_name: Optional[str] = Field(default=None, max_length=120)
    budget: Literal["low", "mid", "high"] = "low"


class ReflectRequest(BaseModel):
    query: str = Field(..., min_length=3, max_length=1500)
    product_name: Optional[str] = Field(default=None, max_length=120)
    company_name: Optional[str] = Field(default=None, max_length=120)
    budget: Literal["low", "mid", "high"] = "low"
    tags: Optional[List[str]] = None


class RecallRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=1000)
    product_name: Optional[str] = Field(default=None, max_length=120)
    company_name: Optional[str] = Field(default=None, max_length=120)
    budget: Literal["low", "mid", "high"] = "mid"
    tags: Optional[List[str]] = None
    max_tokens: int = Field(default=3000, ge=256, le=12000)
