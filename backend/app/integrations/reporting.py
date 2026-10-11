"""Pure in-process report rendering boundary.

The FastAPI reporting feature supplies bounded, authorized ReportDocument values.
This adapter owns PDF/XLSX/CSV/HTML bytes and performs no database access or
subprocess execution.
"""

import csv
import io
import re
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal
from html import escape
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.time import business_now


class ReportRenderError(ValueError):
    def __init__(self, message: str, status_code: int):
        super().__init__(message)
        self.status_code = status_code


@dataclass(frozen=True)
class ReportColumn:
    key: str
    label: str
    kind: str = "text"


@dataclass
class ReportSection:
    title: str
    columns: list[ReportColumn]
    rows: list[dict[str, Any]] = field(default_factory=list)


@dataclass
class ReportDocument:
    report_type: str
    title: str
    context: str
    period_from: date
    period_to: date
    sections: list[ReportSection]
    summary: dict[str, Any] = field(default_factory=dict)
    filename_context: str = "Report"
    currency: str = "INR"
    generated_at: datetime = field(default_factory=business_now)


def display(value: Any, kind: str = "text") -> str:
    if value is None:
        return "—"
    if kind == "money":
        return f"INR {Decimal(value):,.2f}"
    if isinstance(value, (date, datetime)):
        return value.strftime("%d %b %Y")
    return str(value)


def generated_timezone(doc: ReportDocument) -> str:
    return doc.generated_at.tzname() or "business timezone"


def as_json(doc: ReportDocument, preview: bool = False) -> dict[str, Any]:
    sections = []
    for section in doc.sections:
        rows = section.rows[:100] if preview else section.rows
        sections.append({
            "title": section.title,
            "columns": [{"key": c.key, "label": c.label, "kind": c.kind} for c in section.columns],
            "rows": [{k: (str(v) if isinstance(v, Decimal) else v.isoformat() if isinstance(v, (date, datetime)) else v) for k, v in row.items()} for row in rows],
            "total_rows": len(section.rows),
        })
    return {
        "type": doc.report_type,
        "title": doc.title,
        "context": doc.context,
        "period": {"from": doc.period_from, "to": doc.period_to},
        "currency": doc.currency,
        "generated_at": doc.generated_at,
        "summary": {k: str(v) if isinstance(v, Decimal) else v for k, v in doc.summary.items()},
        "sections": sections,
    }


def safe_csv(value: Any) -> Any:
    if not isinstance(value, str):
        return value
    normalized = value.replace("\x00", "")
    if normalized.lstrip().startswith(("=", "+", "-", "@")):
        return "'" + normalized
    return normalized


def render_csv(doc: ReportDocument) -> bytes:
    if len(doc.sections) != 1:
        raise ReportRenderError("CSV is available only for single-table reports", 422)
    section = doc.sections[0]
    stream = io.StringIO(newline="")
    writer = csv.writer(stream, lineterminator="\r\n")
    writer.writerow([column.label for column in section.columns])
    for row in section.rows:
        writer.writerow([
            safe_csv(row.get(column.key)) if column.kind != "date"
            else (row.get(column.key).isoformat() if row.get(column.key) else "")
            for column in section.columns
        ])
    return ("\ufeff" + stream.getvalue()).encode("utf-8")


def render_xlsx(doc: ReportDocument) -> bytes:
    workbook = Workbook()
    workbook.remove(workbook.active)
    used_names: set[str] = set()
    for index, section in enumerate(doc.sections, 1):
        base = re.sub(r"[\\/*?:\[\]]", "", section.title)[:31] or f"Report {index}"
        name = base
        suffix = 2
        while name in used_names:
            tail = f" {suffix}"
            name = base[:31 - len(tail)] + tail
            suffix += 1
        used_names.add(name)
        worksheet = workbook.create_sheet(name)
        worksheet.freeze_panes = "A2"
        worksheet.auto_filter.ref = f"A1:{get_column_letter(len(section.columns))}{max(1, len(section.rows) + 1)}"
        for column_index, column in enumerate(section.columns, 1):
            cell = worksheet.cell(1, column_index, column.label)
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = PatternFill("solid", fgColor="12365A")
            cell.alignment = Alignment(wrap_text=True)
        for row_index, row in enumerate(section.rows, 2):
            for column_index, column in enumerate(section.columns, 1):
                value = row.get(column.key)
                if isinstance(value, datetime):
                    value = value.replace(tzinfo=None)
                elif isinstance(value, Decimal):
                    value = float(value)
                elif isinstance(value, str):
                    value = safe_csv(value)
                cell = worksheet.cell(row_index, column_index, value)
                if column.kind == "money":
                    cell.number_format = '[$INR] #,##0.00'
                elif column.kind == "date":
                    cell.number_format = "dd-mmm-yyyy"
                elif column.kind == "number":
                    cell.number_format = "0.00"
        for column_index, column in enumerate(section.columns, 1):
            values = [column.label, *[display(row.get(column.key), column.kind) for row in section.rows[:200]]]
            worksheet.column_dimensions[get_column_letter(column_index)].width = min(40, max(11, max(len(str(value)) for value in values) + 2))
    metadata = workbook.create_sheet("Report Info", 0)
    info = [
        ("Report", doc.title),
        ("Context", doc.context),
        ("Period", f"{doc.period_from.isoformat()} to {doc.period_to.isoformat()}"),
        (f"Generated ({generated_timezone(doc)})", doc.generated_at.strftime("%Y-%m-%d %H:%M")),
        ("Currency", doc.currency),
        *doc.summary.items(),
    ]
    for row_index, (label, value) in enumerate(info, 1):
        metadata.cell(row_index, 1, label).font = Font(bold=True)
        metadata.cell(row_index, 2, float(value) if isinstance(value, Decimal) else value)
    metadata.column_dimensions["A"].width = 28
    metadata.column_dimensions["B"].width = 42
    stream = io.BytesIO()
    workbook.save(stream)
    return stream.getvalue()


def render_pdf(doc: ReportDocument) -> bytes:
    stream = io.BytesIO()
    page_size = landscape(A4) if any(len(section.columns) > 7 for section in doc.sections) else A4
    pdf = SimpleDocTemplate(stream, pagesize=page_size, rightMargin=14 * mm, leftMargin=14 * mm, topMargin=18 * mm, bottomMargin=16 * mm, title=doc.title, author="APNASTAY")
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("ReportTitle", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=19, leading=23, textColor=colors.HexColor("#12365A"), spaceAfter=7)
    meta_style = ParagraphStyle("ReportMeta", parent=styles["BodyText"], fontName="Helvetica", fontSize=8.5, leading=12, textColor=colors.HexColor("#475569"))
    section_style = ParagraphStyle("ReportSection", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=12, textColor=colors.HexColor("#12365A"), spaceBefore=12, spaceAfter=7)
    story = [
        Paragraph("APNASTAY", ParagraphStyle("Brand", parent=title_style, fontSize=10, textColor=colors.HexColor("#D95F28"))),
        Paragraph(escape(doc.title), title_style),
        Paragraph(f"{escape(doc.context)}<br/>Reporting period: {doc.period_from:%d %b %Y} to {doc.period_to:%d %b %Y}<br/>Generated: {doc.generated_at:%d %b %Y %H:%M} {escape(generated_timezone(doc))} &nbsp; | &nbsp; Currency: {doc.currency}", meta_style),
        Spacer(1, 5 * mm),
    ]
    if doc.summary:
        summary_data = [[Paragraph(escape(str(key)), meta_style), Paragraph(escape(display(value, "money") if isinstance(value, Decimal) else str(value)), ParagraphStyle("SummaryValue", parent=meta_style, alignment=TA_RIGHT, fontName="Helvetica-Bold"))] for key, value in doc.summary.items()]
        summary = Table(summary_data, colWidths=[55 * mm, 38 * mm])
        summary.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F1F5F9")), ("GRID", (0, 0), (-1, -1), .25, colors.HexColor("#CBD5E1")), ("LEFTPADDING", (0, 0), (-1, -1), 6), ("RIGHTPADDING", (0, 0), (-1, -1), 6), ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5)]))
        story.extend([summary, Spacer(1, 4 * mm)])
    for section_index, section in enumerate(doc.sections):
        if section_index:
            story.append(PageBreak())
        story.append(Paragraph(escape(section.title), section_style))
        table_data = [[Paragraph(escape(column.label), ParagraphStyle("TH", parent=meta_style, textColor=colors.white, fontName="Helvetica-Bold", fontSize=7)) for column in section.columns]]
        for row in section.rows:
            table_data.append([Paragraph(escape(display(row.get(column.key), column.kind)), ParagraphStyle("TD", parent=meta_style, fontSize=6.7, leading=8.5)) for column in section.columns])
        if not section.rows:
            story.append(Paragraph("No authoritative records matched the selected period.", meta_style))
            continue
        available = page_size[0] - 28 * mm
        table = Table(table_data, colWidths=[available / len(section.columns)] * len(section.columns), repeatRows=1, hAlign="LEFT")
        table.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#12365A")), ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]), ("GRID", (0, 0), (-1, -1), .25, colors.HexColor("#CBD5E1")), ("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 3), ("RIGHTPADDING", (0, 0), (-1, -1), 3), ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4)]))
        story.append(table)

    def page(canvas, _document):
        canvas.saveState()
        canvas.setFont("Helvetica", 7)
        canvas.setFillColor(colors.HexColor("#64748B"))
        canvas.drawString(14 * mm, 9 * mm, "Private APNASTAY business document")
        canvas.drawRightString(page_size[0] - 14 * mm, 9 * mm, f"Page {canvas.getPageNumber()}")
        canvas.restoreState()

    pdf.build(story, onFirstPage=page, onLaterPages=page)
    return stream.getvalue()


def render_html(doc: ReportDocument) -> bytes:
    sections = []
    for section in doc.sections:
        head = "".join(f"<th>{escape(column.label)}</th>" for column in section.columns)
        body = "".join("<tr>" + "".join(f"<td>{escape(display(row.get(column.key), column.kind))}</td>" for column in section.columns) + "</tr>" for row in section.rows)
        sections.append(f"<section><h2>{escape(section.title)}</h2><table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></section>")
    summary = "".join(f"<div><span>{escape(str(key))}</span><strong>{escape(display(value, 'money') if isinstance(value, Decimal) else str(value))}</strong></div>" for key, value in doc.summary.items())
    html = f'''<!doctype html><html><head><meta charset="utf-8"><title>{escape(doc.title)}</title><style>@page{{size:A4 landscape;margin:14mm}}body{{font-family:Manrope,Arial,sans-serif;color:#172033;margin:30px}}header{{border-bottom:3px solid #12365a;padding-bottom:16px}}.brand{{color:#d95f28;font-weight:800;letter-spacing:.12em}}h1{{color:#12365a;margin:8px 0}}.meta{{color:#64748b;font-size:12px}}.summary{{display:flex;gap:12px;flex-wrap:wrap;margin:18px 0}}.summary div{{border:1px solid #cbd5e1;padding:10px 14px;min-width:150px}}.summary span,.summary strong{{display:block}}.summary span{{font-size:10px;color:#64748b;text-transform:uppercase}}table{{width:100%;border-collapse:collapse;font-size:10px}}th{{background:#12365a;color:white;text-align:left}}th,td{{padding:7px;border:1px solid #cbd5e1;vertical-align:top}}tr:nth-child(even){{background:#f8fafc}}h2{{color:#12365a;margin-top:24px}}@media print{{body{{margin:0}}}}</style></head><body><header><div class="brand">APNASTAY</div><h1>{escape(doc.title)}</h1><div class="meta">{escape(doc.context)} · {doc.period_from:%d %b %Y} to {doc.period_to:%d %b %Y} · Generated {doc.generated_at:%d %b %Y %H:%M} {escape(generated_timezone(doc))} · {doc.currency}</div></header><div class="summary">{summary}</div>{''.join(sections)}</body></html>'''
    return html.encode("utf-8")


def render(doc: ReportDocument, output_format: str) -> tuple[bytes, str]:
    if output_format == "pdf":
        return render_pdf(doc), "application/pdf"
    if output_format == "xlsx":
        return render_xlsx(doc), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    if output_format == "csv":
        return render_csv(doc), "text/csv; charset=utf-8"
    if output_format == "html":
        return render_html(doc), "text/html; charset=utf-8"
    raise ReportRenderError("Unsupported report format", 404)


def safe_filename(value: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "-", value.strip()).strip("-.")
    return cleaned[:80] or "Report"


def professional_filename(doc: ReportDocument, extension: str) -> str:
    period_label = doc.period_from.strftime("%Y-%m") if doc.period_from.day == 1 and doc.period_to.month == doc.period_from.month else f"{doc.period_from:%Y%m%d}-{doc.period_to:%Y%m%d}"
    return f"APNASTAY-{safe_filename(doc.filename_context)}-{safe_filename(doc.title)}-{period_label}.{extension}"
