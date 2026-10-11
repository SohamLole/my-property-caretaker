"""Authoritative status vocabularies for currently implemented domains."""

BOOKING_STATES = frozenset(
    {
        "SUBMITTED",
        "UNDER_REVIEW",
        "ACCEPTED",
        "REJECTED",
        "INVITATION_SENT",
        "AWAITING_ACTIVATION",
        "AWAITING_PAYMENT",
        "CONFIRMED",
        "CANCELLED",
        "EXPIRED",
    }
)
TERMINAL_GATEWAY_STATES = frozenset({"PAID", "REFUND_REPORTED"})
CONFIRMED_PAYMENT_STATES = frozenset({"CONFIRMED", "PAID", "SETTLED"})
CORPORATE_ROLES = frozenset({"CORPORATE_ADMIN", "CORPORATE_FINANCE"})
