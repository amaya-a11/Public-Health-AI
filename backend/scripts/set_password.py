"""
Set a new password for an account (for example the admin account).

Usage (from backend/, venv active):
    python scripts/set_password.py admin

The password is typed at a hidden prompt, so it never appears on screen, in a file,
or in the shell history. Same rules as sign-up: 8-128 characters, at least one letter and one number.
"""

import asyncio
import getpass
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.security import hash_password  # noqa: E402
from app.db.mongodb import get_database  # noqa: E402


async def main(identifier: str) -> None:
    db = await get_database()
    if db is None:
        sys.exit("Could not connect to MongoDB - check MONGODB_URL in backend/.env")
    match = {"$regex": f"^{re.escape(identifier)}$", "$options": "i"}
    user = await db.users.find_one({"$or": [{"username": match}, {"email": match}]})
    if not user:
        sys.exit(f"No user found with username or email '{identifier}'")

    password = getpass.getpass(f"New password for {user['username']}: ")
    if not 8 <= len(password) <= 128 or not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        sys.exit("Password must be 8-128 characters and include at least one letter and one number. Nothing changed.")
    if getpass.getpass("Repeat it: ") != password:
        sys.exit("Passwords do not match. Nothing changed.")

    await db.users.update_one({"_id": user["_id"]}, {"$set": {"hashed_password": hash_password(password)}})
    print(f"Password updated for {user['username']}.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python scripts/set_password.py <username-or-email>")
    asyncio.run(main(sys.argv[1]))
