"""
Change a user's role in MongoDB, e.g. to make someone an admin who can upload and delete PDFs.
Self-registration always creates normal users, so this is the only way to create more admins.

Usage (from backend/, with the venv active):
    python scripts/set_user_role.py <username-or-email> admin
    python scripts/set_user_role.py <username-or-email> user
    python scripts/set_user_role.py --list

The user must log out and back in for the new role to show in the app.
"""

import argparse
import asyncio
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.db.mongodb import get_database  # noqa: E402

ROLES = {"admin": "admin", "user": "General User", "researcher": "researcher"}


async def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("user", nargs="?", help="username or email")
    parser.add_argument("role", nargs="?", choices=sorted(ROLES), help="new role")
    parser.add_argument("--list", action="store_true", help="list users and their roles")
    args = parser.parse_args()

    db = await get_database()
    if db is None:
        sys.exit("Could not connect to MongoDB - check MONGODB_URL in backend/.env")

    if args.list:
        async for u in db.users.find({}, {"_id": 0, "username": 1, "email": 1, "role": 1}).sort("username"):
            print(f"{u.get('username', ''):<30} {u.get('email', ''):<35} {u.get('role', '')}")
        return

    if not args.user or not args.role:
        parser.error("give a username/email and a role, or use --list")

    ident = args.user.strip()
    query = {"$or": [{"username": ident}, {"username": ident.lower()}, {"email": ident.lower()}]}
    user = await db.users.find_one(query)
    if not user:
        sys.exit(f"No user found with username or email '{ident}'")

    new_role = ROLES[args.role]
    await db.users.update_one({"_id": user["_id"]}, {"$set": {"role": new_role}})
    print(f"{user['username']}: role changed from '{user.get('role')}' to '{new_role}'. "
          "They must log out and back in to see the change.")


if __name__ == "__main__":
    asyncio.run(main())
