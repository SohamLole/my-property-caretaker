"""Payment provider contract; accounting Payment models do not implement this."""

from abc import ABC, abstractmethod
from dataclasses import dataclass


class GatewayConfigurationError(RuntimeError):
    pass


class GatewayRequestError(RuntimeError):
    pass


@dataclass(frozen=True)
class ProviderOrder:
    id: str
    amount: int
    currency: str
    status: str


class PaymentGatewayProvider(ABC):
    @property
    @abstractmethod
    def configured(self) -> bool: ...

    @abstractmethod
    def create_order(
        self,
        *,
        amount_subunits: int,
        currency: str,
        receipt: str,
        notes: dict[str, str],
    ) -> ProviderOrder: ...

    @abstractmethod
    def fetch_payment(self, payment_id: str) -> dict: ...

    @abstractmethod
    def verify_checkout_signature(
        self,
        *,
        stored_order_id: str,
        payment_id: str,
        signature: str,
    ) -> bool: ...

    @abstractmethod
    def verify_webhook_signature(self, raw_body: bytes, signature: str) -> bool: ...
