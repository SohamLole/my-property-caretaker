"""Apply the full migration chain and development seed to a disposable database.

The configured PostgreSQL role must be allowed to create and drop databases.
No connection string or credential is printed.
"""

from __future__ import annotations

import os
import subprocess
import sys
import uuid
from pathlib import Path

import psycopg
from dotenv import load_dotenv
from psycopg import sql
from sqlalchemy.engine import make_url


BACKEND_DIR = Path(__file__).resolve().parents[1]
DATABASE_PREFIX = "apnastay_migration_check_"


def main() -> int:
    load_dotenv(BACKEND_DIR / ".env")
    configured = os.getenv("DATABASE_URL", "").strip()
    if not configured:
        raise RuntimeError("DATABASE_URL is required")
    source_url = make_url(configured.replace("postgres://", "postgresql://", 1))
    if not source_url.drivername.startswith("postgresql"):
        raise RuntimeError("Migration validation requires PostgreSQL")

    database_name = f"{DATABASE_PREFIX}{uuid.uuid4().hex[:12]}"
    admin_url = source_url.set(drivername="postgresql", database="postgres")
    disposable_url = source_url.set(database=database_name)
    admin_dsn = admin_url.render_as_string(hide_password=False)
    child_env = os.environ.copy()
    child_env.update(
        {
            "APP_ENV": "development",
            "DATABASE_URL": disposable_url.render_as_string(hide_password=False),
            "SEED_DEVELOPMENT_FIXTURES": "true",
        }
    )

    created = False
    try:
        with psycopg.connect(admin_dsn, autocommit=True) as connection:
            connection.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(database_name)))
        created = True
        print(f"Created disposable database {database_name}")
        subprocess.run(
            [sys.executable, "-m", "alembic", "upgrade", "head"],
            cwd=BACKEND_DIR,
            env=child_env,
            check=True,
        )
        subprocess.run(
            [sys.executable, "-m", "alembic", "check"],
            cwd=BACKEND_DIR,
            env=child_env,
            check=True,
        )
        seed_code = (
            "from app.database import SessionLocal; "
            "from app.services import seed_default_users; "
            "db=SessionLocal(); seed_default_users(db); db.close()"
        )
        subprocess.run(
            [sys.executable, "-c", seed_code],
            cwd=BACKEND_DIR,
            env=child_env,
            check=True,
        )
        print("Full migration chain, schema check, and guarded development seed passed")
        return 0
    finally:
        if created:
            with psycopg.connect(admin_dsn, autocommit=True) as connection:
                connection.execute(
                    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity "
                    "WHERE datname = %s AND pid <> pg_backend_pid()",
                    (database_name,),
                )
                connection.execute(sql.SQL("DROP DATABASE {}").format(sql.Identifier(database_name)))
            print(f"Dropped disposable database {database_name}")


if __name__ == "__main__":
    raise SystemExit(main())
