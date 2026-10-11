"""Exact server-side money helpers. Persisted values remain decimal rupees."""

from decimal import Decimal


ZERO = Decimal("0.00")
SUBUNITS_PER_RUPEE = Decimal("100")


def to_subunits(amount: Decimal) -> int:
    subunits = amount * SUBUNITS_PER_RUPEE
    if subunits != subunits.to_integral_value():
        raise ValueError("Money amount has unsupported precision")
    return int(subunits)


def from_subunits(amount_subunits: int) -> Decimal:
    return Decimal(amount_subunits) / SUBUNITS_PER_RUPEE
