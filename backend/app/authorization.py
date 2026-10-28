"""Server-side role and tenant/property/organization scope resolution.

Routes pass the authenticated User into these helpers. Client-supplied identifiers
never establish scope.
"""

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    BillingAccount,
    CorporateAccount,
    CorporateMembership,
    PartnerMembership,
    PartnerOrganization,
    PartnerProperty,
    Property,
    PropertyAdminMembership,
    Tenant,
    User,
)
from app.statuses import CORPORATE_ROLES


def require_role(user: User, *roles: str, detail: str = "Access denied") -> User:
    if user.role not in roles:
        raise HTTPException(status_code=403, detail=detail)
    return user


def corporate_membership(
    db: Session,
    user: User,
    *,
    detail: str = "Active corporate membership required",
) -> CorporateMembership:
    membership = db.execute(
        select(CorporateMembership).where(
            CorporateMembership.user_id == user.id,
            CorporateMembership.status == "ACTIVE",
            CorporateMembership.role.in_(CORPORATE_ROLES),
        )
    ).scalar_one_or_none()
    if membership is None:
        raise HTTPException(status_code=403, detail=detail)
    return membership


def corporate_billing_account(
    db: Session,
    membership: CorporateMembership,
    *,
    detail: str = "Corporate billing account not configured",
) -> BillingAccount:
    account = db.execute(
        select(BillingAccount).where(
            BillingAccount.corporate_account_id == membership.corporate_account_id
        )
    ).scalar_one_or_none()
    if account is None:
        raise HTTPException(status_code=404, detail=detail)
    return account


def corporate_billing_context(
    db: Session,
    user: User,
) -> tuple[CorporateMembership, CorporateAccount, BillingAccount]:
    membership = corporate_membership(
        db, user, detail="Active corporate billing membership required"
    )
    account = db.get(CorporateAccount, membership.corporate_account_id)
    billing = corporate_billing_account(
        db,
        membership,
        detail="Corporate billing account is not configured",
    )
    if account is None:
        raise HTTPException(
            status_code=404,
            detail="Corporate billing account is not configured",
        )
    return membership, account, billing


def tenant_context(
    db: Session,
    user: User,
    *,
    access_detail: str = "Tenant access required",
    missing_detail: str = "Tenant profile not linked",
) -> Tenant:
    require_role(user, "tenant", detail=access_detail)
    tenant = db.execute(
        select(Tenant).where(Tenant.user_id == user.id)
    ).scalar_one_or_none()
    if tenant is None:
        raise HTTPException(status_code=403, detail=missing_detail)
    return tenant


def apnastay_property_scope(db: Session, user: User) -> list[Property]:
    if user.role == "admin":
        return list(
            db.execute(
                select(Property)
                .where(Property.ownership_type == "APNASTAY")
                .order_by(Property.name)
            ).scalars()
        )
    if user.role == "property_admin":
        properties = list(
            db.execute(
                select(Property)
                .join(PropertyAdminMembership)
                .where(
                    PropertyAdminMembership.user_id == user.id,
                    PropertyAdminMembership.status == "ACTIVE",
                    Property.ownership_type == "APNASTAY",
                )
                .order_by(Property.name)
            ).scalars()
        )
        if len(properties) != 1:
            raise HTTPException(
                status_code=403,
                detail="Property Admin must have exactly one active APNASTAY property assignment",
            )
        return properties
    raise HTTPException(status_code=403, detail="Property reporting access required")


def partner_scope(
    db: Session, user: User
) -> tuple[list[PartnerOrganization], list[Property]]:
    if user.role == "admin":
        organizations = list(
            db.execute(
                select(PartnerOrganization).order_by(PartnerOrganization.name)
            ).scalars()
        )
        properties = list(
            db.execute(
                select(Property).join(PartnerProperty).order_by(Property.name)
            ).scalars()
        )
        return organizations, properties
    require_role(user, "partner", detail="Partner reporting access required")
    organizations = list(
        db.execute(
            select(PartnerOrganization)
            .join(PartnerMembership)
            .where(
                PartnerMembership.user_id == user.id,
                PartnerMembership.status == "ACTIVE",
            )
        ).scalars()
    )
    organization_ids = [item.id for item in organizations]
    properties = (
        list(
            db.execute(
                select(Property)
                .join(PartnerProperty)
                .where(
                    PartnerProperty.partner_organization_id.in_(organization_ids),
                    Property.ownership_type == "PARTNER",
                )
                .order_by(Property.name)
            ).scalars()
        )
        if organization_ids
        else []
    )
    return organizations, properties


def booking_operation_property_ids(db: Session, user: User) -> set[str] | None:
    if user.role == "admin":
        return None
    if user.role == "property_admin":
        property_ids = set(
            db.execute(
                select(PropertyAdminMembership.property_id)
                .join(Property, Property.id == PropertyAdminMembership.property_id)
                .where(
                    PropertyAdminMembership.user_id == user.id,
                    PropertyAdminMembership.status == "ACTIVE",
                    Property.ownership_type == "APNASTAY",
                )
            ).scalars()
        )
        if len(property_ids) != 1:
            raise HTTPException(
                status_code=403,
                detail="Property Admin must have exactly one active property assignment",
            )
        return property_ids
    if user.role == "partner":
        organization_ids = select(PartnerMembership.partner_organization_id).where(
            PartnerMembership.user_id == user.id,
            PartnerMembership.status == "ACTIVE",
        )
        return set(
            db.execute(
                select(PartnerProperty.property_id)
                .join(Property, Property.id == PartnerProperty.property_id)
                .where(
                    PartnerProperty.partner_organization_id.in_(organization_ids),
                    Property.ownership_type == "PARTNER",
                )
            ).scalars()
        )
    raise HTTPException(status_code=403, detail="Booking operations access required")
