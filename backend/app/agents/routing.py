"""
Agent routing: which agent acts next is decided by the agents themselves.

Every agent ends its turn with a decision {action, next, reason}. The orchestrator follows `next`,
but only along the transitions allowed below: an agent can choose its successor, it cannot jump
anywhere. An invalid or missing choice falls back to the default path. This is used by both the
HTTP orchestrator (app/agents/orchestrator.py) and the in-process runner (evaluation scripts).

    router -> safety -> retrieval -> generator -> evaluator -> end
                  \\-> evaluator (blocked)
                              \\-> evaluator (no usable evidence)
                                                    evaluator -> generator (revise, once)
"""

import logging
from typing import Any, Callable, Dict, List, Optional

logger = logging.getLogger("publichealth_ai.routing")

END = "end"
START = "router"
ALLOWED_NEXT = {
    "router": {"safety"},
    "safety": {"retrieval", "evaluator"},
    "retrieval": {"generator", "evaluator"},
    "generator": {"evaluator"},
    "evaluator": {"generator", END},
}
DEFAULT_NEXT = {"router": "safety", "safety": "retrieval", "retrieval": "generator",
                "generator": "evaluator", "evaluator": END}
MAX_STEPS = 10  # hard stop against loops


def next_agent(current: str, decision: Optional[Dict[str, Any]]) -> str:
    """The agent the current one chose, if that move is allowed; otherwise the default path."""
    chosen = (decision or {}).get("next")
    if chosen in ALLOWED_NEXT[current]:
        return chosen
    logger.warning("Agent %s chose invalid next step %r; using default %r", current, chosen, DEFAULT_NEXT[current])
    return DEFAULT_NEXT[current]


def run_local(state: Dict[str, Any], handlers: Dict[str, Callable[[dict], dict]]) -> Dict[str, Any]:
    """Run the agents in-process, following their decisions (used by the evaluation scripts)."""
    decisions: List[Dict[str, Any]] = []
    snapshots: Dict[str, Dict[str, Any]] = {}
    current = START
    for _ in range(MAX_STEPS):
        state = handlers[current](state)
        decision = dict(state.get("decision") or {})
        following = next_agent(current, decision)
        decisions.append({"agent": current, **decision, "next": following})
        snapshots[current] = {"retrieved_chunks": list(state.get("retrieved_chunks") or [])}
        if following == END:
            break
        current = following
    state["agent_decisions"] = decisions
    state["retrieval_snapshot"] = snapshots.get("retrieval", {}).get("retrieved_chunks", [])
    return state
