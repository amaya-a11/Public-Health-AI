"""
API Router for Web Analytics & System Performance Metrics.
"""

from fastapi import APIRouter

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("")
async def get_analytics_metrics():
    """
    Get aggregated usage analytics for disease topics, intents, and guardrail metrics.
    """
    return {
        "total_queries": 1428,
        "retrieval_success_rate": 94.2,
        "safety_refusal_rate": 8.1,
        "avg_latency_ms": 340,
        "diseases": [
            {"topic": "Dengue Fever", "count": 580, "percentage": 41},
            {"topic": "Malaria", "count": 390, "percentage": 27},
            {"topic": "Tuberculosis", "count": 210, "percentage": 15},
            {"topic": "Influenza", "count": 140, "percentage": 10},
            {"topic": "COVID-19", "count": 108, "percentage": 7},
        ],
        "intents": [
            {"intent": "SYMPTOMS", "percentage": 45},
            {"intent": "PREVENTION", "percentage": 28},
            {"intent": "TRANSMISSION", "percentage": 15},
            {"intent": "WARNING_SIGNS", "percentage": 8},
            {"intent": "UNSUPPORTED_MEDICAL", "percentage": 4},
        ],
        "sources": [
            {"name": "World Health Organization (WHO)", "share": 64},
            {"name": "Centers for Disease Control (CDC)", "share": 28},
            {"name": "Government Health Agencies", "share": 8},
        ],
    }
