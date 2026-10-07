import base64
import hashlib
import hmac
import json
from abc import ABC, abstractmethod
from dataclasses import dataclass
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from app.config import settings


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
    def create_order(self, *, amount_subunits: int, currency: str, receipt: str, notes: dict[str, str]) -> ProviderOrder: ...

    @abstractmethod
    def fetch_payment(self, payment_id: str) -> dict: ...

    @abstractmethod
    def verify_checkout_signature(self, *, stored_order_id: str, payment_id: str, signature: str) -> bool: ...

    @abstractmethod
    def verify_webhook_signature(self, raw_body: bytes, signature: str) -> bool: ...


class RazorpayProvider(PaymentGatewayProvider):
    api_base = "https://api.razorpay.com/v1"

    @property
    def configured(self) -> bool:
        return bool(settings.razorpay_key_id and settings.razorpay_key_secret)

    def _request(self, method: str, path: str, payload: dict | None = None) -> dict:
        if not self.configured:
            raise GatewayConfigurationError("Online payments are not configured")
        credentials = base64.b64encode(f"{settings.razorpay_key_id}:{settings.razorpay_key_secret}".encode()).decode()
        body = json.dumps(payload).encode() if payload is not None else None
        request = Request(
            f"{self.api_base}{path}", data=body, method=method,
            headers={"Authorization": f"Basic {credentials}", "Content-Type": "application/json"},
        )
        try:
            with urlopen(request, timeout=15) as response:
                return json.loads(response.read().decode())
        except (HTTPError, URLError, TimeoutError, json.JSONDecodeError) as exc:
            raise GatewayRequestError("Razorpay request failed") from exc

    def create_order(self, *, amount_subunits: int, currency: str, receipt: str, notes: dict[str, str]) -> ProviderOrder:
        data = self._request("POST", "/orders", {"amount": amount_subunits, "currency": currency, "receipt": receipt[:40], "notes": notes, "partial_payment": False})
        return ProviderOrder(id=data["id"], amount=int(data["amount"]), currency=data["currency"], status=data["status"])

    def fetch_payment(self, payment_id: str) -> dict:
        return self._request("GET", f"/payments/{payment_id}")

    def verify_checkout_signature(self, *, stored_order_id: str, payment_id: str, signature: str) -> bool:
        if not self.configured:
            return False
        digest = hmac.new(settings.razorpay_key_secret.encode(), f"{stored_order_id}|{payment_id}".encode(), hashlib.sha256).hexdigest()
        return hmac.compare_digest(digest, signature)

    def verify_webhook_signature(self, raw_body: bytes, signature: str) -> bool:
        if not settings.razorpay_webhook_secret:
            return False
        digest = hmac.new(settings.razorpay_webhook_secret.encode(), raw_body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(digest, signature)


def get_payment_provider() -> RazorpayProvider:
    return RazorpayProvider()
