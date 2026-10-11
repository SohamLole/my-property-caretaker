"""APNASTAY FastAPI composition root."""

import logging
import os

import uvicorn
from fastapi import APIRouter, Depends, FastAPI
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from starlette.middleware.cors import CORSMiddleware

from app.auth import get_current_user, router as auth_router
from app.config import settings
from app.corporate import create_corporate_router
from app.database import SessionLocal, get_db
from app.leads import router as leads_router
from app.marketplace import create_marketplace_router
from app.reporting import create_reporting_router
from app.services import seed_default_users

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(title="My Property Caretaker API")
api_router = APIRouter(prefix="/api")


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
app.include_router(auth_router)
app.include_router(leads_router)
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
