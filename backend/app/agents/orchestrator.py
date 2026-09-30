"""
Orchestrator for the PHAI Agent Protocol: a LangGraph workflow whose every step is an HTTP call.

Each node packs ONLY the fields the next agent's contract lists as inputs into an AgentMessage,
POSTs it to that agent's endpoint, checks the reply envelope, and merges ONLY the contract's output
fields back into the pipeline state. Which agent runs next is not fixed: every agent's reply
carries a decision, and conditional edges follow it (within the moves allowed in routing.py), so
blocked questions skip retrieval and the LLM, questions without evidence skip the LLM, and an
ungrounded answer loops back to the Generator. Every request/reply pair is recorded in
`protocol_trace`, which the chat UI shows as the agents' conversation.
"""

import time
import uuid
from typing import Any, Dict, List, TypedDict

import httpx
from langgraph.graph import StateGraph, END

from app.agents.protocol import (
    AGENT_CONTRACTS,
    AGENT_KEY_HEADER,
    ORCHESTRATOR,
    PIPELINE_ORDER,
    AgentMessage,
    agent_base_url,
    agent_shared_secret,
)
from app.agents.rag_agents import AgentState
from app.agents.routing import ALLOWED_NEXT, END as ROUTE_END, START, next_agent
from app.core.config import get_settings


class AgentProtocolError(RuntimeError):
    """An agent could not be reached, or answered with an error envelope."""


class OrchestratorState(AgentState, total=False):
    conversation_id: str
    protocol_trace: List[Dict[str, Any]]


def _summarize(value: Any) -> Any:
    """Shorten a payload value for the trace shown in the UI (full passages would be huge)."""
    if isinstance(value, str):
        return value if len(value) <= 160 else value[:157] + "..."
    if isinstance(value, list):
        if value and isinstance(value[0], dict) and "text" in value[0]:
            return [f"[{i}] {c.get('title') or c.get('filename')} p.{c.get('page_number')}"
                    for i, c in enumerate(value, 1)]
        return [_summarize(v) for v in value[:10]]
    if isinstance(value, dict):
        return {k: _summarize(v) for k, v in value.items() if k not in ("retrieved_evidence", "metadata")}
    return value


def _agent_node(agent_name: str):
    contract = AGENT_CONTRACTS[agent_name]

    async def node(state: OrchestratorState) -> Dict[str, Any]:
        request = AgentMessage(
            conversation_id=state["conversation_id"],
            sender=ORCHESTRATOR,
            recipient=agent_name,
            type="request",
            payload={field: state.get(field) for field in contract.inputs},
        )
        started = time.perf_counter()
        try:
            async with httpx.AsyncClient(base_url=agent_base_url(),
                                         timeout=get_settings().agent_timeout_seconds) as client:
                http_reply = await client.post(contract.endpoint, json=request.model_dump(),
                                               headers={AGENT_KEY_HEADER: agent_shared_secret()})
        except httpx.HTTPError as err:
            raise AgentProtocolError(f"{contract.title} unreachable at {agent_base_url()}{contract.endpoint}: {err}") from err
        elapsed_ms = round((time.perf_counter() - started) * 1000)

        if http_reply.status_code != 200:
            raise AgentProtocolError(f"{contract.title} returned HTTP {http_reply.status_code}: {http_reply.text[:200]}")
        reply = AgentMessage.model_validate(http_reply.json())
        if reply.type == "error" or reply.in_reply_to != request.message_id:
            raise AgentProtocolError(f"{contract.title} error: {reply.error or 'reply does not match request'}")

        decision = reply.payload.get("decision") or {}
        trace_entry = {
            "step": len(state.get("protocol_trace", [])) + 1,
            "agent": agent_name,
            "title": contract.title,
            "endpoint": f"POST {contract.endpoint}",
            "http_status": http_reply.status_code,
            "duration_ms": elapsed_ms,
            "decision": {**decision, "next": next_agent(agent_name, decision)},
            "request": {**request.model_dump(exclude={"payload"}), "payload": _summarize(request.payload)},
            "response": {**reply.model_dump(exclude={"payload"}), "payload": _summarize(reply.payload)},
        }
        outputs = {field: reply.payload.get(field) for field in contract.outputs}
        return {**outputs, "protocol_trace": state.get("protocol_trace", []) + [trace_entry]}

    return node


def _router_for(agent_name: str):
    """Conditional edge: go where the agent that just replied decided (if that move is allowed)."""
    def route(state: OrchestratorState) -> str:
        return next_agent(agent_name, state.get("decision"))
    return route


def _build_graph():
    workflow = StateGraph(OrchestratorState)
    for name in PIPELINE_ORDER:
        workflow.add_node(name, _agent_node(name))
    workflow.set_entry_point(START)
    for name in PIPELINE_ORDER:
        targets = {t: (END if t == ROUTE_END else t) for t in ALLOWED_NEXT[name]}
        workflow.add_conditional_edges(name, _router_for(name), targets)
    return workflow.compile()


_graph = _build_graph()


async def run_pipeline(user_query: str) -> OrchestratorState:
    """Run the full agent pipeline over HTTP; returns the final state including protocol_trace."""
    return await _graph.ainvoke(
        {"user_query": user_query, "conversation_id": f"conv_{uuid.uuid4().hex[:12]}", "protocol_trace": []},
        {"recursion_limit": 12},
    )
