"""Lightweight HS256 JWT token utilities and role helpers for Agri-Vision."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time
from typing import Any

from fastapi import Header, HTTPException

JWT_SECRET = os.getenv("AGRI_VISION_JWT_SECRET", "agri-vision-dev-secret-change-in-production")
JWT_EXPIRY_SECONDS = int(os.getenv("AGRI_VISION_JWT_EXPIRY_SECONDS", "86400"))


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def create_access_token(subject: str, role: str, extra: dict[str, Any] | None = None) -> str:
    """Create a signed HS256 JWT token for farmer or field officer sessions."""
    now = int(time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    payload: dict[str, Any] = {
        "sub": subject,
        "role": role,
        "iat": now,
        "exp": now + JWT_EXPIRY_SECONDS,
    }
    if extra:
        payload.update(extra)

    header_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    signature = hmac.new(JWT_SECRET.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header_b64}.{payload_b64}.{_b64url_encode(signature)}"


def decode_access_token(token: str) -> dict[str, Any]:
    """Verify HS256 signature and expiration, returning payload claims."""
    parts = token.split(".")
    if len(parts) != 3:
        raise ValueError("Malformed authorization token.")

    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(JWT_SECRET.encode("utf-8"), signing_input, hashlib.sha256).digest()
    actual_sig = _b64url_decode(sig_b64)

    if not hmac.compare_digest(expected_sig, actual_sig):
        raise ValueError("Invalid token signature.")

    payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    if int(payload.get("exp", 0)) < int(time.time()):
        raise ValueError("Token has expired. Please sign in again.")

    return payload


def extract_optional_user(authorization: str | None = Header(default=None)) -> dict[str, Any] | None:
    """Decode Bearer token if supplied; returns None when omitted, raises 401 if invalid."""
    if not authorization:
        return None
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status_code=401, detail="Invalid Authorization header format. Expected Bearer token.")
    try:
        return decode_access_token(token.strip())
    except ValueError as err:
        raise HTTPException(status_code=401, detail=str(err)) from err


def require_authenticated_user(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    """Require any valid Farmer or Field Officer Bearer token."""
    user = extract_optional_user(authorization)
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Authentication required. Please sign in to access claim records.",
        )
    if user.get("role") not in ("farmer", "officer"):
        raise HTTPException(status_code=403, detail="Invalid user role in token.")
    return user


def require_officer_user(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    """Require a valid Field Officer Bearer token."""
    user = extract_optional_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Officer authentication required. Please sign in at /officer/login.")
    if user.get("role") != "officer":
        raise HTTPException(status_code=403, detail="Field Officer role privileges are required for this operation.")
    return user
