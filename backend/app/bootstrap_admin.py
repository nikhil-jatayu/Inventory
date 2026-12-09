"""Provision the initial Inventory admin from deployment secrets."""

import os

from sqlalchemy import select

from app.core.database import SessionLocal
from app.models import Role, User
from app.schemas.users import UserCreate
from app.services.users import create_user


def main() -> None:
    username = os.getenv("BOOTSTRAP_ADMIN_USERNAME")
    password = os.getenv("BOOTSTRAP_ADMIN_PASSWORD")
    if username is None and password is None:
        print("Admin bootstrap skipped: no bootstrap credentials configured.")
        return

    with SessionLocal() as db:
        active_admin = db.scalar(
            select(User.id)
            .where(User.role == Role.ADMIN, User.is_active.is_(True))
            .limit(1)
        )
        if active_admin is not None:
            print("Admin bootstrap skipped: an active admin already exists.")
            return

        if not username or not password:
            raise SystemExit("Set both BOOTSTRAP_ADMIN_USERNAME and BOOTSTRAP_ADMIN_PASSWORD.")
        if len(password) < 16 or len(password.encode("utf-8")) > 72:
            raise SystemExit("Use a bootstrap password of at least 16 characters and at most 72 UTF-8 bytes.")

        # Suppress validation input/output because the payload contains a password.
        try:
            payload = UserCreate(
                username=username.strip(),
                full_name="Inventory Administrator",
                password=password,
                role=Role.ADMIN,
            )
        except ValueError:
            raise SystemExit("Invalid bootstrap admin username or password.") from None

        create_user(db, payload)
        print("Initial Inventory admin created.")


if __name__ == "__main__":
    main()
