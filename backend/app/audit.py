"""Central audit-write helpers. Callers control the surrounding transaction."""

from sqlalchemy.orm import Session

from app.models import AuditEvent, CorporateAuditEvent, CorporateMembership


def record_audit(
    db: Session,
    event_type: str,
    entity_type: str,
    entity_id: str,
    detail: str,
    actor_user_id: str | None = None,
) -> None:
    db.add(
        AuditEvent(
            actor_user_id=actor_user_id,
            event_type=event_type,
            entity_type=entity_type,
            entity_id=entity_id,
            detail=detail[:500],
        )
    )


def record_corporate_audit(
    db: Session,
    membership: CorporateMembership,
    action: str,
    detail: str,
) -> None:
    db.add(
        CorporateAuditEvent(
            corporate_account_id=membership.corporate_account_id,
            actor_membership_id=membership.id,
            action=action,
            detail=detail[:500],
        )
    )
