import secrets
import time
from typing import Optional

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from pydantic import BaseModel

from config import settings

router = APIRouter()

_signer = URLSafeTimedSerializer(settings.secret_key)

COOKIE_NAME = "session"
SESSION_MAX_AGE = 7 * 24 * 60 * 60  # 7 days
TICKET_TTL = 30  # seconds

_tickets: dict[str, float] = {}


class LoginRequest(BaseModel):
    token: str


@router.post("/login")
def login(body: LoginRequest, response: Response):
    if not secrets.compare_digest(body.token, settings.auth_token):
        raise HTTPException(status_code=401, detail="invalid token")

    cookie_value = _signer.dumps({"authed": True})
    response.set_cookie(
        COOKIE_NAME,
        cookie_value,
        httponly=True,
        samesite="lax",
        secure=False,
        max_age=SESSION_MAX_AGE,
    )
    return {"status": "ok"}


def require_session(session: Optional[str] = Cookie(default=None, alias=COOKIE_NAME)) -> None:
    if session is None:
        raise HTTPException(status_code=401, detail="not authenticated")
    try:
        _signer.loads(session, max_age=SESSION_MAX_AGE)
    except (BadSignature, SignatureExpired):
        raise HTTPException(status_code=401, detail="invalid or expired session")


@router.get("/ws-ticket")
def ws_ticket(_: None = Depends(require_session)):
    _purge_expired_tickets()
    ticket = secrets.token_urlsafe(32)
    _tickets[ticket] = time.time() + TICKET_TTL
    return {"ticket": ticket}


def _purge_expired_tickets() -> None:
    now = time.time()
    expired = [t for t, exp in _tickets.items() if exp < now]
    for t in expired:
        del _tickets[t]


def consume_ticket(ticket: str) -> bool:
    """Validate and burn a single-use ws-ticket. Returns True if it was valid."""
    expires_at = _tickets.pop(ticket, None)
    if expires_at is None:
        return False
    return time.time() <= expires_at
