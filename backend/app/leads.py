"""Public assessment leads and Super Admin lead operations."""

from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.authorization import require_role
from app.database import get_db
from app.integrations.email import send_lead_notification_email
from app.models import Lead as LeadModel
from app.models import User
from app.rate_limit import enforce_rate_limit
from app.config import settings
from app.schemas import Lead, LeadCreate, LeadStats, LeadStatusResponse

router = APIRouter(prefix="/api/leads", tags=["Property assessment leads"])
VALID_LEAD_STATUSES = frozenset({"new", "contacted", "closed"})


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
        "message": lead.message, "created_at": lead.created_at.isoformat(),
    })
    return serialize_lead(lead)


@router.get("", response_model=list[Lead])
def list_leads(admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[Lead]:
    del admin
    leads = db.execute(select(LeadModel).order_by(LeadModel.created_at.desc())).scalars().all()
    return [serialize_lead(lead) for lead in leads]


@router.get("/stats", response_model=LeadStats)
def lead_stats(admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> LeadStats:
    del admin
    total = db.scalar(select(func.count()).select_from(LeadModel)) or 0
    new = db.scalar(select(func.count()).select_from(LeadModel).where(LeadModel.status == "new")) or 0
    contacted = db.scalar(select(func.count()).select_from(LeadModel).where(LeadModel.status != "new")) or 0
    return LeadStats(total=total, new=new, contacted=contacted)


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
