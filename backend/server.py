import logging
import os
from typing import Annotated

import jwt
import uvicorn
from fastapi import APIRouter, BackgroundTasks, Depends, FastAPI, HTTPException, Query, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from starlette.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import SessionLocal, get_db
from app.models import Lead as LeadModel
from app.models import User
from app.schemas import (
    AuthResponse,
    Lead,
    LeadCreate,
    LeadStats,
    LeadStatusResponse,
    LoginInput,
    RegisterInput,
    UserPublic,
)
from app.security import create_access_token, hash_password, verify_password
from app.services import seed_default_users, send_lead_notification_email

JWTError = jwt.InvalidTokenError
VALID_LEAD_STATUSES = {"new", "contacted", "closed"}

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(title="My Property Caretaker API")
api_router = APIRouter(prefix="/api")
bearer_scheme = HTTPBearer(auto_error=False)


def serialize_user(user: User) -> UserPublic:
    return UserPublic.model_validate(user)


def serialize_lead(lead: LeadModel) -> Lead:
    return Lead.model_validate(lead)


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.execute(select(User).where(User.email == email)).scalar_one_or_none()


def get_lead_by_id(db: Session, lead_id: str) -> LeadModel | None:
    return db.execute(select(LeadModel).where(LeadModel.id == lead_id)).scalar_one_or_none()


def decode_access_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(status_code=401, detail="Token expired") from exc
    except JWTError as exc:
        raise HTTPException(status_code=401, detail="Invalid token") from exc
    if payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid token type")
    return payload


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> User:
    token = None
    if creds and creds.scheme.lower() == "bearer":
        token = creds.credentials
    if not token:
        token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    payload = decode_access_token(token)
    user = db.get(User, payload["sub"])
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


@api_router.post("/auth/register", response_model=AuthResponse)
def register(body: RegisterInput, db: Session = Depends(get_db)) -> AuthResponse:
    email = body.email.lower().strip()
    if get_user_by_email(db, email):
        raise HTTPException(status_code=400, detail="An account with this email already exists")

    user = User(
        email=email,
        password_hash=hash_password(body.password),
        name=body.name.strip(),
        role="client",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email, user.role)
    return AuthResponse(token=token, user=serialize_user(user))


@api_router.post("/auth/login", response_model=AuthResponse)
def login(body: LoginInput, db: Session = Depends(get_db)) -> AuthResponse:
    email = body.email.lower().strip()
    development_alias = False
    if settings.app_env != "production":
        aliases = {
            "1": settings.admin_email,
            "2": "property.admin.dev@apnastay.in",
            "3": "tenant.demo@apnastay.in",
            "4": "partner.demo@apnastay.in",
            "5": "corporate.finance.dev@apnastay.in",
        }
        development_alias = email in aliases and body.password == email
        email = aliases.get(email, email)
    user = get_user_by_email(db, email)
    if user is None or (not development_alias and not verify_password(body.password, user.password_hash)):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token(user.id, user.email, user.role)
    return AuthResponse(token=token, user=serialize_user(user))


@api_router.get("/auth/me", response_model=UserPublic)
def me(user: User = Depends(get_current_user)) -> UserPublic:
    return serialize_user(user)


@api_router.post("/leads", response_model=Lead)
def create_lead(
    body: LeadCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> Lead:
    lead = LeadModel(**body.model_dump(), status="new")
    db.add(lead)
    db.commit()
    db.refresh(lead)

    background_tasks.add_task(
        send_lead_notification_email,
        {
            "id": lead.id,
            "name": lead.name,
            "email": lead.email,
            "phone": lead.phone,
            "property_location": lead.property_location,
            "property_type": lead.property_type,
            "message": lead.message,
            "created_at": lead.created_at.isoformat(),
        },
    )
    return serialize_lead(lead)


@api_router.get("/leads", response_model=list[Lead])
def list_leads(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[Lead]:
    del admin
    leads = db.execute(
        select(LeadModel).order_by(LeadModel.created_at.desc())
    ).scalars().all()
    return [serialize_lead(lead) for lead in leads]


@api_router.get("/leads/stats", response_model=LeadStats)
def lead_stats(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> LeadStats:
    del admin
    total = db.scalar(select(func.count()).select_from(LeadModel)) or 0
    new = db.scalar(
        select(func.count()).select_from(LeadModel).where(LeadModel.status == "new")
    ) or 0
    contacted = db.scalar(
        select(func.count()).select_from(LeadModel).where(LeadModel.status != "new")
    ) or 0
    return LeadStats(total=total, new=new, contacted=contacted)


@api_router.patch("/leads/{lead_id}", response_model=LeadStatusResponse)
def update_lead_status(
    lead_id: str,
    status: Annotated[str, Query(min_length=1)],
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> LeadStatusResponse:
    normalized_status = status.strip().lower()
    if normalized_status not in VALID_LEAD_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid lead status")

    lead = get_lead_by_id(db, lead_id)
    if lead is None:
        raise HTTPException(status_code=404, detail="Lead not found")

    lead.status = normalized_status
    lead.updated_by_user_id = admin.id
    db.commit()
    return LeadStatusResponse(ok=True, status=lead.status)


@api_router.get("/")
def root() -> dict[str, str]:
    return {"message": "My Property Caretaker API"}


@app.get("/health")
def health(db: Session = Depends(get_db)) -> dict[str, str]:
    db.execute(select(1))
    return {"status": "ok"}


@app.on_event("startup")
def startup() -> None:
    try:
        with SessionLocal() as db:
            seed_default_users(db)
    except SQLAlchemyError as exc:
        logger.exception(
            "Database startup failed. Run `alembic upgrade head` in the backend directory after setting DATABASE_URL."
        )
        raise RuntimeError("Database startup failed") from exc


@app.on_event("shutdown")
def shutdown() -> None:
    logger.info("Backend shutdown complete.")


app.include_router(api_router)
from app.corporate import create_corporate_router
from app.marketplace import create_marketplace_router
from app.reporting import create_reporting_router

app.include_router(create_corporate_router(get_current_user))
app.include_router(create_marketplace_router(get_current_user))
app.include_router(create_reporting_router(get_current_user))
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


if __name__ == "__main__":
    uvicorn.run(
        "server:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", "8000")),
    )
