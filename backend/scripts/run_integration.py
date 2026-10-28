"""Run the backend integration suite against an isolated PostgreSQL database."""

from __future__ import annotations

import os
import socket
import subprocess
import sys
import time
import uuid
from pathlib import Path
from urllib.request import urlopen

import psycopg
from dotenv import load_dotenv
from psycopg import sql
from sqlalchemy.engine import make_url


BACKEND_DIR = Path(__file__).resolve().parents[1]
DATABASE_PREFIX = "apnastay_integration_"


def available_port() -> int:
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        return listener.getsockname()[1]


def wait_until_ready(url: str, process: subprocess.Popen, timeout: float = 30) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if process.poll() is not None:
            raise RuntimeError(f"Backend exited before readiness (code {process.returncode})")
        try:
            with urlopen(url, timeout=1) as response:
                if response.status == 200:
                    return
        except Exception:
            time.sleep(0.25)
    raise RuntimeError("Backend did not become ready within 30 seconds")


def main() -> int:
    load_dotenv(BACKEND_DIR / ".env")
    configured = os.getenv("DATABASE_URL", "").strip()
    if not configured:
        raise RuntimeError("DATABASE_URL is required")
    source_url = make_url(configured.replace("postgres://", "postgresql://", 1))
    if not source_url.drivername.startswith("postgresql"):
        raise RuntimeError("Integration tests require PostgreSQL")

    database_name = f"{DATABASE_PREFIX}{uuid.uuid4().hex[:12]}"
    admin_url = source_url.set(drivername="postgresql", database="postgres")
    disposable_url = source_url.set(database=database_name)
    admin_dsn = admin_url.render_as_string(hide_password=False)
    port = available_port()
    base_url = f"http://127.0.0.1:{port}"
    child_env = os.environ.copy()
    child_env.update(
        {
            "APP_ENV": "development",
            "DATABASE_URL": disposable_url.render_as_string(hide_password=False),
            "SEED_DEVELOPMENT_FIXTURES": "true",
            "ADMIN_EMAIL": "admin@mypropertycaretaker.com",
            "ADMIN_PASSWORD": "Admin@2025",
            "DEMO_CLIENT_EMAIL": "client@mypropertycaretaker.com",
            "DEMO_CLIENT_PASSWORD": "Client@2025",
            "REACT_APP_BACKEND_URL": base_url,
        }
    )

    process: subprocess.Popen | None = None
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
        process = subprocess.Popen(
            [
                sys.executable,
                "-m",
                "uvicorn",
                "server:app",
                "--host",
                "127.0.0.1",
                "--port",
                str(port),
            ],
            cwd=BACKEND_DIR,
            env=child_env,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        wait_until_ready(f"{base_url}/health/ready", process)
        completed = subprocess.run(
            [
                sys.executable,
                "-m",
                "pytest",
                "--basetemp=.pytest_tmp/integration",
            ],
            cwd=BACKEND_DIR,
            env=child_env,
            check=False,
        )
        return completed.returncode
    finally:
        if process is not None and process.poll() is None:
            process.terminate()
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=5)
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
