"""
API Router for Administrative User Management and System Audit Logs.
"""

from fastapi import APIRouter, Depends
from typing import List, Dict
from app.security.auth import require_admin
from app.models.auth import UserResponse

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/users", response_model=List[Dict])
async def list_users(current_admin: UserResponse = Depends(require_admin)):
    """
    Retrieve registered user profiles. Restricted to administrators.
    """
    return [
        {"username": "admin", "email": "admin@publichealth.ai", "role": "admin", "full_name": "Dr. Sarah Chen (Admin)"},
        {"username": "user", "email": "researcher@publichealth.ai", "role": "user", "full_name": "Public Health Researcher"},
    ]


@router.get("/logs", response_model=List[str])
async def get_audit_logs(current_admin: UserResponse = Depends(require_admin)):
    """
    Retrieve system security and safety audit logs. Restricted to administrators.
    """
    return [
        "[2026-08-19 13:22:01] INFO | publichealth_ai | Agent 1 Query Analysis completed (Intent: SYMPTOMS, Risk: LOW)",
        "[2026-08-19 13:22:02] INFO | publichealth_ai | Agent 2 Retrieval returned 5 evidence chunks from WHO index",
        "[2026-08-19 13:22:03] INFO | publichealth_ai | Agent 3 Response generated with 3 verified citations",
        "[2026-08-19 13:22:04] INFO | publichealth_ai | Guardrails validated citations and attached public health disclaimer",
    ]
