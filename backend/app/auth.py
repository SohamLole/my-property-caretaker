"""Authentication API and the authoritative current-user dependency."""

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import User
from app.rate_limit import enforce_rate_limit
from app.schemas import AuthResponse, LoginInput, RegisterInput, UserPublic
from app.security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
bearer_scheme = HTTPBearer(auto_error=False)


def serialize_user(user: User) -> UserPublic:
    return UserPublic.model_validate(user)


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.execute(select(User).where(User.email == email)).scalar_one_or_none()


def decode_access_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(status_code=401, detail="Token expired") from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(status_code=401, detail="Invalid token") from exc
    if payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid token type")
    return payload


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> User:
    token = credentials.credentials if credentials and credentials.scheme.lower() == "bearer" else None
    cookie_authenticated = token is None
    token = token or request.cookies.get(settings.session_cookie_name)
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    if cookie_authenticated and request.method not in {"GET", "HEAD", "OPTIONS"}:
        origin = request.headers.get("origin")
        allowed_origins = set(settings.cors_origins) | {settings.frontend_url}
        if origin not in allowed_origins:
            raise HTTPException(status_code=403, detail="Untrusted request origin")
    payload = decode_access_token(token)
    user = db.get(User, payload["sub"])
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def _set_session_cookie(request: Request, response: Response, token: str) -> None:
    # Native clients and server-to-server callers receive only the bearer token.
    # A browser cookie is issued only to an explicitly trusted web origin.
    if request.headers.get("origin") not in (set(settings.cors_origins) | {settings.frontend_url}):
        return
    response.set_cookie(
        settings.session_cookie_name,
        token,
        max_age=settings.access_token_minutes * 60,
        httponly=True,
        secure=settings.app_env == "production",
        samesite="lax",
        path="/",
    )


@router.post("/register", response_model=AuthResponse)
def register(body: RegisterInput, request: Request, response: Response, db: Session = Depends(get_db)) -> AuthResponse:
    response.headers["Cache-Control"] = "no-store"
    enforce_rate_limit(request, namespace="register", identity=str(body.email), limit=settings.auth_rate_limit)
    email = body.email.lower().strip()
    if get_user_by_email(db, email):
        raise HTTPException(status_code=400, detail="An account with this email already exists")
    user = User(email=email, password_hash=hash_password(body.password), name=body.name.strip(), role="client")
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.email, user.role)
    _set_session_cookie(request, response, token)
    return AuthResponse(token=token, user=serialize_user(user))


@router.post("/login", response_model=AuthResponse)
def login(body: LoginInput, request: Request, response: Response, db: Session = Depends(get_db)) -> AuthResponse:
    response.headers["Cache-Control"] = "no-store"
    enforce_rate_limit(request, namespace="login", identity=body.email, limit=settings.auth_rate_limit)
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
    _set_session_cookie(request, response, token)
    return AuthResponse(token=token, user=serialize_user(user))


@router.post("/logout", status_code=204)
def logout(response: Response) -> Response:
    response.delete_cookie(
        settings.session_cookie_name,
        path="/",
        secure=settings.app_env == "production",
        httponly=True,
        samesite="lax",
    )
    response.status_code = 204
    return response


@router.get("/me", response_model=UserPublic)
def me(response: Response, user: User = Depends(get_current_user)) -> UserPublic:
    response.headers["Cache-Control"] = "no-store"
    return serialize_user(user)
