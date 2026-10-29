"""Public assessment leads and Super Admin lead operations."""

import logging
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.authorization import require_role
from app.database import get_db
from app.integrations.email import send_lead_notification_email, send_lead_reply_email
from app.models import Lead as LeadModel, LeadOutboundMessage as LeadOutboundMessageModel
from app.models import User
from app.rate_limit import enforce_rate_limit
from app.config import settings
from app.schemas import Lead, LeadCreate, LeadMessageCreate, LeadOutboundMessagePublic, LeadStats, LeadStatusResponse
from app.time import utc_now

router = APIRouter(prefix="/api/leads", tags=["Property assessment leads"])
VALID_LEAD_STATUSES = frozenset({"new", "contacted", "closed"})
logger = logging.getLogger(__name__)


def require_admin(user: User = Depends(get_current_user)) -> User:
    return require_role(user, "admin", detail="Admin access required")


def serialize_lead(lead: LeadModel) -> Lead:
    return Lead.model_validate(lead)


@router.post("", response_model=Lead)
def create_lead(body: LeadCreate, request: Request, background_tasks: BackgroundTasks, db: Session = Depends(get_db)) -> Lead:
    enforce_rate_limit(
        request,
        namespace="assessment-lead",
        identity=str(body.email),
        limit=settings.public_lead_rate_limit,
    )
    lead = LeadModel(**body.model_dump(), status="new")
    db.add(lead)
    db.commit()
    db.refresh(lead)
    background_tasks.add_task(send_lead_notification_email, {
        "id": lead.id, "name": lead.name, "email": lead.email, "phone": lead.phone,
        "property_location": lead.property_location, "property_type": lead.property_type,
        "services_requested": lead.services_requested, "current_stage": lead.current_stage,
        "preferred_timing": lead.preferred_timing, "priorities": lead.priorities,
        "preferred_contact": lead.preferred_contact,
        "message": lead.message, "created_at": lead.created_at.isoformat(),
    })
    return serialize_lead(lead)


@router.get("", response_model=list[Lead])
def list_leads(response: Response, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[Lead]:
    del admin
    response.headers["Cache-Control"] = "no-store"
    leads = db.execute(select(LeadModel).order_by(LeadModel.created_at.desc())).scalars().all()
    return [serialize_lead(lead) for lead in leads]


@router.get("/stats", response_model=LeadStats)
def lead_stats(response: Response, admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> LeadStats:
    del admin
    response.headers["Cache-Control"] = "no-store"
    total = db.scalar(select(func.count()).select_from(LeadModel)) or 0
    new = db.scalar(select(func.count()).select_from(LeadModel).where(LeadModel.status == "new")) or 0
    contacted = db.scalar(select(func.count()).select_from(LeadModel).where(LeadModel.status != "new")) or 0
    return LeadStats(total=total, new=new, contacted=contacted)


@router.get("/{lead_id}/messages", response_model=list[LeadOutboundMessagePublic])
def list_lead_messages(
    lead_id: str,
    response: Response,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[LeadOutboundMessageModel]:
    del admin
    response.headers["Cache-Control"] = "no-store"
    lead = db.get(LeadModel, lead_id)
    if lead is None:
        raise HTTPException(status_code=404, detail="Lead not found")
    return db.execute(
        select(LeadOutboundMessageModel)
        .where(LeadOutboundMessageModel.lead_id == lead_id)
        .order_by(LeadOutboundMessageModel.created_at.desc())
        .limit(50)
    ).scalars().all()


@router.post("/{lead_id}/messages", response_model=LeadOutboundMessagePublic, status_code=201)
def send_lead_message(
    lead_id: str,
    body: LeadMessageCreate,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> LeadOutboundMessageModel:
    lead = db.get(LeadModel, lead_id)
    if lead is None:
        raise HTTPException(status_code=404, detail="Lead not found")
    if not settings.smtp_username or not settings.smtp_password:
        raise HTTPException(status_code=503, detail="Email sending is not configured. Set SMTP credentials before sending.")
    enforce_rate_limit(request, namespace="admin-lead-message", identity=admin.id, limit=30)

    outbound = LeadOutboundMessageModel(
        lead_id=lead.id,
        sender_user_id=admin.id,
        recipient_email=lead.email,
        subject=body.subject,
        body=body.body,
        delivery_status="pending",
    )
    db.add(outbound)
    db.commit()
    db.refresh(outbound)

    try:
        send_lead_reply_email(recipient=lead.email, subject=body.subject, body=body.body)
    except Exception:
        logger.exception("Admin lead email delivery failed for message %s", outbound.id)
        outbound.delivery_status = "failed"
        db.commit()
        raise HTTPException(status_code=503, detail="Email could not be delivered. Please check SMTP and retry.")

    outbound.delivery_status = "sent"
    outbound.sent_at = utc_now()
    if lead.status == "new":
        lead.status = "contacted"
        lead.updated_by_user_id = admin.id
    db.commit()
    db.refresh(outbound)
    return outbound


@router.patch("/{lead_id}", response_model=LeadStatusResponse)
def update_lead_status(
    lead_id: str,
    status: Annotated[str, Query(min_length=1)],
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> LeadStatusResponse:
    normalized_status = status.strip().lower()
    if normalized_status not in VALID_LEAD_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid lead status")
    lead = db.execute(select(LeadModel).where(LeadModel.id == lead_id)).scalar_one_or_none()
    if lead is None:
        raise HTTPException(status_code=404, detail="Lead not found")
    lead.status = normalized_status
    lead.updated_by_user_id = admin.id
    db.commit()
    return LeadStatusResponse(ok=True, status=lead.status)
