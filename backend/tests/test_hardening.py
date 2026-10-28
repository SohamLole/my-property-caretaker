"""Focused security and production-readiness regression tests."""

from __future__ import annotations

import hashlib
import hmac
import io
import os
import subprocess
import sys
from datetime import date
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace

from openpyxl import load_workbook

from app.integrations import razorpay
from app.integrations.razorpay import RazorpayProvider
from app.integrations.reporting import (
    ReportColumn,
    ReportDocument,
    ReportSection,
    render_csv,
    render_pdf,
    render_xlsx,
    safe_filename,
)
from app.money import from_subunits, to_subunits


BACKEND_DIR = Path(__file__).resolve().parents[1]


def sample_report(value: str = "ordinary") -> ReportDocument:
    return ReportDocument(
        report_type="test",
        title="Security export",
        context="Authorized test context",
        period_from=date(2026, 10, 1),
        period_to=date(2026, 10, 31),
        sections=[
            ReportSection(
                "Rows",
                [
                    ReportColumn("name", "Name"),
                    ReportColumn("amount", "Amount", "money"),
                    ReportColumn("day", "Date", "date"),
                ],
                [{"name": value, "amount": Decimal("1234.56"), "day": date(2026, 10, 11)}],
            )
        ],
    )


def test_money_uses_exact_subunits() -> None:
    assert to_subunits(Decimal("1234.56")) == 123456
    assert from_subunits(123456) == Decimal("1234.56")


def test_report_outputs_are_real_documents() -> None:
    document = sample_report()
    pdf = render_pdf(document)
    xlsx = render_xlsx(document)
    csv = render_csv(document)
    assert pdf.startswith(b"%PDF-") and b"%%EOF" in pdf[-1024:]
    assert xlsx.startswith(b"PK")
    workbook = load_workbook(io.BytesIO(xlsx), data_only=False)
    assert workbook["Rows"]["B2"].value == 1234.56
    assert csv.startswith(b"\xef\xbb\xbf")
    assert b"1234.56" in csv


def test_spreadsheet_formula_injection_is_neutralized() -> None:
    document = sample_report(" =HYPERLINK(\"https://example.invalid\")")
    csv = render_csv(document).decode("utf-8-sig")
    assert "' =HYPERLINK" in csv
    workbook = load_workbook(io.BytesIO(render_xlsx(document)), data_only=False)
    cell = workbook["Rows"]["A2"]
    assert cell.data_type != "f"
    assert str(cell.value).startswith("'")


def test_safe_report_filename_removes_path_and_control_characters() -> None:
    assert safe_filename("../../Tenant\nReport?.csv") == "Tenant-Report-.csv"


def test_razorpay_signatures_are_bound_to_stored_order(monkeypatch) -> None:
    secret = "unit-test-secret"
    monkeypatch.setattr(
        razorpay,
        "settings",
        SimpleNamespace(
            razorpay_key_id="rzp_test_unit",
            razorpay_key_secret=secret,
            razorpay_webhook_secret="webhook-secret",
        ),
    )
    provider = RazorpayProvider()
    signature = hmac.new(secret.encode(), b"order_stored|pay_1", hashlib.sha256).hexdigest()
    assert provider.verify_checkout_signature(
        stored_order_id="order_stored", payment_id="pay_1", signature=signature
    )
    assert not provider.verify_checkout_signature(
        stored_order_id="order_other", payment_id="pay_1", signature=signature
    )
    raw = b'{"event":"payment.captured"}'
    webhook_signature = hmac.new(b"webhook-secret", raw, hashlib.sha256).hexdigest()
    assert provider.verify_webhook_signature(raw, webhook_signature)
    assert not provider.verify_webhook_signature(raw + b" ", webhook_signature)


def run_config_import(**updates: str) -> subprocess.CompletedProcess[str]:
    environment = os.environ.copy()
    environment.update(
        {
            "APP_ENV": "production",
            "DATABASE_URL": "postgresql://user:password@db.invalid/apnastay",
            "JWT_SECRET": "x" * 40,
            "FRONTEND_URL": "https://app.example.com",
            "CORS_ORIGINS": "https://app.example.com",
            "SEED_DEVELOPMENT_FIXTURES": "false",
            "RAZORPAY_MODE": "test",
            "RAZORPAY_KEY_ID": "",
            "RAZORPAY_KEY_SECRET": "",
            "RAZORPAY_WEBHOOK_SECRET": "",
            "SMTP_USERNAME": "",
            "SMTP_PASSWORD": "",
        }
    )
    environment.update(updates)
    return subprocess.run(
        [sys.executable, "-c", "from app.config import settings; print(settings.app_env)"],
        cwd=BACKEND_DIR,
        env=environment,
        text=True,
        capture_output=True,
        check=False,
    )


def test_production_config_accepts_only_safe_baseline() -> None:
    completed = run_config_import()
    assert completed.returncode == 0, completed.stderr
    assert completed.stdout.strip() == "production"


def test_production_config_rejects_dev_seed_and_weak_secret() -> None:
    seeded = run_config_import(SEED_DEVELOPMENT_FIXTURES="true")
    weak = run_config_import(JWT_SECRET="short")
    assert seeded.returncode != 0
    assert "SEED_DEVELOPMENT_FIXTURES" in seeded.stderr
    assert weak.returncode != 0
    assert "at least 32 bytes" in weak.stderr

