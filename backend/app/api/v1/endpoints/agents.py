"""
Agent endpoints for the PHAI Agent Protocol (see app/agents/protocol.py).

Each agent is reachable at POST /api/v1/agents/{agent} and only speaks AgentMessage envelopes.
The handlers are plain `def` functions, so FastAPI runs them in its thread pool: an agent doing
slow work (Gemini calls, vector search) never blocks the server that is also orchestrating it.
"""

import hmac
import logging
from typing import Callable, Dict, List

from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.agents import rag_agents
from app.core.security import require_admin
from app.agents.protocol import (
    AGENT_CONTRACTS,
    AGENT_KEY_HEADER,
    PIPELINE_ORDER,
    PROTOCOL_VERSION,
    AgentMessage,
    agent_shared_secret,
)

logger = logging.getLogger("publichealth_ai.agents.api")
router = APIRouter(prefix="/agents", tags=["agents"])

AGENT_HANDLERS: Dict[str, Callable[[dict], dict]] = {
    "router": rag_agents.router_agent,
    "safety": rag_agents.safety_agent,
    "retrieval": rag_agents.retrieval_agent,
    "generator": rag_agents.response_generator_agent,
    "evaluator": rag_agents.evaluator_agent,
}


@router.get("")
def list_agents(current_user: dict = Depends(require_admin)) -> Dict[str, object]:
    """Agent cards: every agent's role, endpoint and the fields it accepts and returns (admins only)."""
    return {
        "protocol": PROTOCOL_VERSION,
        "transport": "HTTP POST, JSON body (AgentMessage envelope)",
        "auth": f"{AGENT_KEY_HEADER} header (internal shared secret)",
        "pipeline": PIPELINE_ORDER,
        "agents": [
            {**AGENT_CONTRACTS[name].model_dump(), "endpoint": AGENT_CONTRACTS[name].endpoint}
            for name in PIPELINE_ORDER
        ],
    }


@router.post("/{agent_name}", response_model=AgentMessage)
def handle_agent_message(
    agent_name: str,
    message: AgentMessage,
    x_agent_key: str = Header(default="", alias=AGENT_KEY_HEADER),
) -> AgentMessage:
    """Receive a request envelope, run the agent on the fields its contract allows, reply."""
    if not hmac.compare_digest(x_agent_key, agent_shared_secret()):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or missing agent key.")

    contract = AGENT_CONTRACTS.get(agent_name)
    if contract is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown agent '{agent_name}'.")

    def reply(**fields) -> AgentMessage:
        return AgentMessage(
            conversation_id=message.conversation_id,
            in_reply_to=message.message_id,
            sender=agent_name,
            recipient=message.sender,
            **fields,
        )

    problems: List[str] = []
    if message.protocol != PROTOCOL_VERSION:
        problems.append(f"unsupported protocol '{message.protocol}' (expected {PROTOCOL_VERSION})")
    if message.type != "request":
        problems.append(f"expected a request, got '{message.type}'")
    if message.recipient != agent_name:
        problems.append(f"message is addressed to '{message.recipient}', not '{agent_name}'")
    missing = [f for f in contract.inputs if f not in message.payload]
    if missing:
        problems.append(f"missing input fields: {', '.join(missing)}")
    if problems:
        return reply(type="error", error="; ".join(problems))

    # The agent sees only the inputs its contract declares, nothing else from the sender
    state = {field: message.payload[field] for field in contract.inputs}
    try:
        result = AGENT_HANDLERS[agent_name](state)
    except Exception as err:
        logger.exception("Agent %s failed on message %s", agent_name, message.message_id)
        return reply(type="error", error=f"{type(err).__name__}: {err}")

    return reply(type="response", payload={field: result.get(field) for field in contract.outputs})
