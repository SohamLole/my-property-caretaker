from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import logging
import smtplib
from datetime import datetime, timezone, timedelta
from email.message import EmailMessage
from typing import List, Optional, Annotated

import bcrypt
import jwt
from bson import ObjectId
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, BackgroundTasks
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, ConfigDict, EmailStr, BeforeValidator

# ---------------------------------------------------------------------------
# Database
# ---------------------------------------------------------------------------
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_MINUTES = 60 * 24 * 7  # 7 days for a marketing-site portal
LEAD_NOTIFICATION_EMAIL_TO = os.environ.get("LEAD_NOTIFICATION_EMAIL_TO", "soham.s.lole@gmail.com")
SMTP_HOST = os.environ.get("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.environ.get("SMTP_PORT", "587"))
SMTP_USE_TLS = os.environ.get("SMTP_USE_TLS", "true").strip().lower() == "true"
SMTP_USERNAME = os.environ.get("SMTP_USERNAME", "").strip()
SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD", "").strip()
SMTP_FROM_EMAIL = os.environ.get("SMTP_FROM_EMAIL", SMTP_USERNAME or LEAD_NOTIFICATION_EMAIL_TO).strip()

app = FastAPI(title="My Property Caretaker API")
api_router = APIRouter(prefix="/api")
bearer_scheme = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Helpers: passwords & tokens
# ---------------------------------------------------------------------------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "type": "access",
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_MINUTES),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def send_lead_notification_email(lead: dict) -> None:
    if not LEAD_NOTIFICATION_EMAIL_TO:
        logger.info("Lead notification email skipped because no recipient is configured.")
        return

    if not SMTP_USERNAME or not SMTP_PASSWORD:
        logger.warning("Lead notification email skipped because SMTP credentials are missing.")
        return

    message = EmailMessage()
    message["Subject"] = f"New Property Assessment Request: {lead['name']}"
    message["From"] = SMTP_FROM_EMAIL
    message["To"] = LEAD_NOTIFICATION_EMAIL_TO
    message.set_content(
        "\n".join(
            [
                "A new property assessment request has been submitted.",
                "",
                f"Lead ID: {lead['id']}",
                f"Name: {lead['name']}",
                f"Email: {lead['email']}",
                f"Phone: {lead['phone']}",
                f"Property Location: {lead['property_location']}",
                f"Property Type: {lead.get('property_type') or 'Not specified'}",
                f"Message: {lead.get('message') or 'Not provided'}",
                f"Submitted At: {lead['created_at']}",
            ]
        )
    )

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=20) as smtp:
            if SMTP_USE_TLS:
                smtp.starttls()
            smtp.login(SMTP_USERNAME, SMTP_PASSWORD)
            smtp.send_message(message)
        logger.info("Lead notification email sent for %s", lead["id"])
    except Exception:
        logger.exception("Failed to send lead notification email for %s", lead["id"])


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------
PyObjectId = Annotated[str, BeforeValidator(str)]


class UserPublic(BaseModel):
    id: str
    email: EmailStr
    name: str
    role: str


class RegisterInput(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1)


class LoginInput(BaseModel):
    email: EmailStr
    password: str


class AuthResponse(BaseModel):
    token: str
    user: UserPublic


class LeadCreate(BaseModel):
    name: str = Field(min_length=1)
    email: EmailStr
    phone: str = Field(min_length=4)
    property_location: str = Field(min_length=1)
    property_type: Optional[str] = None
    message: Optional[str] = None


class Lead(BaseModel):
    id: str
    name: str
    email: EmailStr
    phone: str
    property_location: str
    property_type: Optional[str] = None
    message: Optional[str] = None
    status: str = "new"
    created_at: str


# ---------------------------------------------------------------------------
# Auth dependency
# ---------------------------------------------------------------------------
async def get_current_user(
    request: Request,
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> dict:
    token = None
    if creds and creds.scheme.lower() == "bearer":
        token = creds.credentials
    if not token:
        token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["_id"] = str(user["_id"])
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


# ---------------------------------------------------------------------------
# Auth routes
# ---------------------------------------------------------------------------
@api_router.post("/auth/register", response_model=AuthResponse)
async def register(body: RegisterInput):
    email = body.email.lower().strip()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="An account with this email already exists")
    doc = {
        "email": email,
        "password_hash": hash_password(body.password),
        "name": body.name.strip(),
        "role": "client",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    result = await db.users.insert_one(doc)
    uid = str(result.inserted_id)
    token = create_access_token(uid, email, "client")
    return {"token": token, "user": {"id": uid, "email": email, "name": doc["name"], "role": "client"}}


@api_router.post("/auth/login", response_model=AuthResponse)
async def login(body: LoginInput):
    email = body.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    uid = str(user["_id"])
    token = create_access_token(uid, email, user.get("role", "client"))
    return {
        "token": token,
        "user": {"id": uid, "email": user["email"], "name": user.get("name", ""), "role": user.get("role", "client")},
    }


@api_router.get("/auth/me", response_model=UserPublic)
async def me(user: dict = Depends(get_current_user)):
    return {"id": user["_id"], "email": user["email"], "name": user.get("name", ""), "role": user.get("role", "client")}


# ---------------------------------------------------------------------------
# Lead routes
# ---------------------------------------------------------------------------
@api_router.post("/leads", response_model=Lead)
async def create_lead(body: LeadCreate, background_tasks: BackgroundTasks):
    doc = body.model_dump()
    doc["status"] = "new"
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.leads.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    background_tasks.add_task(send_lead_notification_email, doc.copy())
    return doc


@api_router.get("/leads", response_model=List[Lead])
async def list_leads(admin: dict = Depends(require_admin)):
    leads = await db.leads.find().sort("created_at", -1).to_list(1000)
    for l in leads:
        l["id"] = str(l.pop("_id"))
    return leads


@api_router.get("/leads/stats")
async def lead_stats(admin: dict = Depends(require_admin)):
    total = await db.leads.count_documents({})
    new = await db.leads.count_documents({"status": "new"})
    return {"total": total, "new": new, "contacted": total - new}


@api_router.patch("/leads/{lead_id}")
async def update_lead_status(lead_id: str, status: str, admin: dict = Depends(require_admin)):
    await db.leads.update_one({"_id": ObjectId(lead_id)}, {"$set": {"status": status}})
    return {"ok": True}


@api_router.get("/")
async def root():
    return {"message": "My Property Caretaker API"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Startup: indexes + seed accounts
# ---------------------------------------------------------------------------
async def seed_user(email: str, password: str, name: str, role: str):
    existing = await db.users.find_one({"email": email})
    if existing is None:
        await db.users.insert_one({
            "email": email,
            "password_hash": hash_password(password),
            "name": name,
            "role": role,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info("Seeded %s account: %s", role, email)
    elif not verify_password(password, existing.get("password_hash", "")):
        await db.users.update_one({"email": email}, {"$set": {"password_hash": hash_password(password)}})


@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await seed_user(
        os.environ.get("ADMIN_EMAIL", "admin@mypropertycaretaker.com"),
        os.environ.get("ADMIN_PASSWORD", "Admin@2025"),
        "Admin",
        "admin",
    )
    await seed_user(
        os.environ.get("DEMO_CLIENT_EMAIL", "client@mypropertycaretaker.com"),
        os.environ.get("DEMO_CLIENT_PASSWORD", "Client@2025"),
        "Rajesh Menon",
        "client",
    )


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
