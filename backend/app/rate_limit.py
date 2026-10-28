"""Small bounded single-process limiter for abuse-sensitive endpoints.

Production deployments with more than one API process must replace this adapter
with a shared store. The interface keeps that change outside domain routes.
"""

import hashlib
from collections import OrderedDict, deque
from datetime import timedelta
from threading import Lock

from fastapi import HTTPException, Request

from app.config import settings
from app.time import utc_now

_MAX_KEYS = 10_000
_buckets: OrderedDict[str, deque] = OrderedDict()
_lock = Lock()


def enforce_rate_limit(
    request: Request,
    *,
    namespace: str,
    identity: str,
    limit: int,
    window: timedelta = timedelta(hours=1),
) -> None:
    ip = request.client.host if request.client else "unknown"
    material = f"{namespace}|{ip}|{identity.strip().lower()}"
    key = hashlib.sha256(f"{settings.jwt_secret}|{material}".encode()).hexdigest()
    now = utc_now()
    cutoff = now - window
    with _lock:
        bucket = _buckets.setdefault(key, deque())
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= limit:
            raise HTTPException(status_code=429, detail="Too many attempts. Please try again later.")
        bucket.append(now)
        _buckets.move_to_end(key)
        while len(_buckets) > _MAX_KEYS:
            _buckets.popitem(last=False)
