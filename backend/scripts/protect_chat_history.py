"""
One-off migration: bring chat history saved before the data-protection fix up to the new rules.

Old records stored the raw question (possibly with names, phone numbers, emails) and the answer
in plain text. This script, for each such record: removes personal details from the question with
the Router agent's redaction, encrypts question and answer, and deletes the plain-text fields.

Usage (from backend/, venv active):
    python scripts/protect_chat_history.py            # dry run: report only, changes nothing
    python scripts/protect_chat_history.py --apply    # rewrite the records
"""

import argparse
import asyncio
import sys
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.agents.rag_agents import router_agent  # noqa: E402
from app.core.protection import encrypt_text  # noqa: E402
from app.db.mongodb import get_database  # noqa: E402


async def main(apply: bool) -> None:
    db = await get_database()
    if db is None:
        sys.exit("Could not connect to MongoDB - check MONGODB_URL in backend/.env")

    legacy = db.chat_history.find({"query": {"$exists": True}})
    total = with_pii = 0
    async for doc in legacy:
        total += 1
        routed = router_agent({"user_query": doc.get("query") or ""})
        if routed["pii_redacted"]:
            with_pii += 1
        if apply:
            await db.chat_history.update_one(
                {"_id": doc["_id"]},
                {
                    "$set": {
                        "id": doc.get("id") or f"hist_{uuid.uuid4().hex[:12]}",
                        "query_enc": encrypt_text(routed["sanitized_query"]),
                        "response_enc": encrypt_text(doc.get("response") or ""),
                        "pii_redacted": routed["pii_redacted"],
                    },
                    "$unset": {"query": "", "response": ""},
                },
            )

    print(f"Plain-text records: {total} ({with_pii} contained personal details).")
    print("Rewritten: redacted and encrypted." if apply else "Dry run: nothing changed. Re-run with --apply.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true", help="rewrite the records (default: report only)")
    asyncio.run(main(parser.parse_args().apply))
