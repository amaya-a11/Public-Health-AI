"""
PHAI Agent Protocol (phai-agent/1.0): how the PublicHealth-AI agents talk to each other.

Transport: HTTP POST with a JSON body, one endpoint per agent: POST /api/v1/agents/{agent}.
Every request and reply is an AgentMessage envelope (below). Agents never share memory: the
orchestrator sends each agent ONLY the fields its contract lists as inputs, and takes back ONLY
the fields it lists as outputs. So the raw question (which may hold personal details) reaches the
Router alone; every later agent sees the redacted text.

Agent endpoints are internal: each request must carry the shared secret in the X-Agent-Key header.
GET /api/v1/agents returns the agent cards (name, role, endpoint, input/output fields).
"""

import hashlib
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field

from app.core.config import get_settings

PROTOCOL_VERSION = "phai-agent/1.0"
AGENT_KEY_HEADER = "X-Agent-Key"
ORCHESTRATOR = "orchestrator"


class AgentContract(BaseModel):
    """What an agent accepts and returns: its 'agent card'."""
    name: str
    title: str
    role: str
    inputs: List[str]
    outputs: List[str]

    @property
    def endpoint(self) -> str:
        return f"/api/v1/agents/{self.name}"


# Inputs/outputs are field names of the pipeline state. Every agent also returns a `decision`
# {action, next, reason}: the agent chooses which agent acts next (see app/agents/routing.py).
AGENT_CONTRACTS: Dict[str, AgentContract] = {
    c.name: c for c in [
        AgentContract(
            name="router", title="Router Agent",
            role="Removes personal details (PII), corrects spelling, extracts medical entities (NER) and "
                 "classifies the intent.",
            inputs=["user_query"],
            outputs=["sanitized_query", "pii_redacted", "spelling_corrections", "entities", "intent",
                     "intent_confidence", "intent_method", "intent_cues", "query_vector", "decision"],
        ),
        AgentContract(
            name="safety", title="Safety Agent",
            role="Blocks personal dosing, self-diagnosis and self-harm requests, using its own rules and the "
                 "Router's intent; a blocked question skips retrieval and the LLM.",
            inputs=["sanitized_query", "intent", "intent_confidence", "intent_method"],
            outputs=["is_high_risk", "safety_reason", "generated_response", "citations", "decision"],
        ),
        AgentContract(
            name="retrieval", title="Retrieval Agent",
            role="Hybrid search; checks the passages actually cover the question, reformulates the query from "
                 "entities and intent and searches again if not, and skips the LLM when evidence is missing.",
            inputs=["sanitized_query", "is_high_risk", "query_vector", "entities", "intent"],
            outputs=["retrieved_chunks", "quota_exhausted", "retrieval_attempts", "generated_response",
                     "citations", "decision"],
        ),
        AgentContract(
            name="generator", title="Response Generator Agent",
            role="Writes an answer from the retrieved passages only, with citations and no medicine doses; "
                 "revises it when the Evaluator sends feedback.",
            inputs=["sanitized_query", "is_high_risk", "retrieved_chunks", "quota_exhausted", "feedback",
                    "generation_attempts", "llm_usage"],
            outputs=["generated_response", "citations", "retrieved_chunks", "generation_attempts", "llm_usage",
                     "decision"],
        ),
        AgentContract(
            name="evaluator", title="Evaluator Agent",
            role="Checks the answer is grounded in the retrieved sources; sends an ungrounded answer back to the "
                 "Generator once with feedback; assembles the final output.",
            inputs=["sanitized_query", "intent", "intent_confidence", "intent_method", "intent_cues", "entities",
                    "pii_redacted", "spelling_corrections", "is_high_risk", "safety_reason", "generated_response",
                    "citations", "retrieved_chunks", "retrieval_attempts", "generation_attempts", "llm_usage"],
            outputs=["evaluator_passed", "feedback", "final_output", "decision"],
        ),
    ]
}
PIPELINE_ORDER = ["router", "safety", "retrieval", "generator", "evaluator"]


class AgentMessage(BaseModel):
    """The envelope every agent request and reply uses."""
    protocol: str = PROTOCOL_VERSION
    message_id: str = Field(default_factory=lambda: f"msg_{uuid.uuid4().hex[:12]}")
    conversation_id: str
    in_reply_to: Optional[str] = None
    sender: str
    recipient: str
    type: Literal["request", "response", "error"]
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    payload: Dict[str, Any] = Field(default_factory=dict)
    error: Optional[str] = None


def agent_shared_secret() -> str:
    """AGENT_SHARED_SECRET from .env, or one derived from the JWT secret so it is never empty."""
    settings = get_settings()
    if settings.agent_shared_secret:
        return settings.agent_shared_secret
    return hashlib.sha256(f"phai-agent|{settings.jwt_secret_key}".encode("utf-8")).hexdigest()


def agent_base_url() -> str:
    settings = get_settings()
    return (settings.agent_base_url or f"http://127.0.0.1:{settings.api_port}").rstrip("/")
