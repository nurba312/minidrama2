
import os
import hmac
import hashlib
import json
import time

from urllib.parse import parse_qsl
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="MiniDrama API", version="1.0.0")

BOT_TOKEN = os.getenv("BOT_TOKEN", "")

ALLOWED_ORIGINS = [
    "https://minidrama2-ashen.vercel.app",
    "https://minidrama2-1yfr.vercel.app"
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)


def validate_telegram_init_data(init_data: str):
    if not BOT_TOKEN:
        raise HTTPException(503, "BOT_TOKEN is not configured")

    if not init_data or len(init_data) > 16000:
        raise HTTPException(401, "Invalid initData")

    try:
        pairs = parse_qsl(
            init_data,
            keep_blank_values=True,
            strict_parsing=True
        )

        values = dict(pairs)

        if len(values) != len(pairs):
            raise HTTPException(401, "Duplicate parameters")

    except ValueError:
        raise HTTPException(401, "Malformed initData")

    received_hash = values.pop("hash", None)

    if not received_hash:
        raise HTTPException(401, "Missing signature")

    data_check_string = "\n".join(
        f"{key}={value}"
        for key, value in sorted(values.items())
    )

    secret_key = hmac.new(
        b"WebAppData",
        BOT_TOKEN.encode(),
        hashlib.sha256
    ).digest()

    calculated_hash = hmac.new(
        secret_key,
        data_check_string.encode(),
        hashlib.sha256
    ).hexdigest()

    if not hmac.compare_digest(calculated_hash, received_hash):
        raise HTTPException(401, "Invalid Telegram signature")

    try:
        auth_date = int(values.get("auth_date", "0"))
    except ValueError:
        raise HTTPException(401, "Invalid auth_date")

    now = int(time.time())

    if auth_date <= 0 or now - auth_date > 86400:
        raise HTTPException(401, "Telegram session expired")

    if auth_date > now + 30:
        raise HTTPException(401, "Invalid auth_date")

    try:
        user = json.loads(values.get("user", "{}"))
    except json.JSONDecodeError:
        raise HTTPException(401, "Invalid user data")

    if not isinstance(user, dict) or not user.get("id"):
        raise HTTPException(401, "Telegram user ID missing")

    return user


def get_user(authorization: str):
    if not authorization.startswith("tma "):
        raise HTTPException(401, "Telegram authorization required")

    return validate_telegram_init_data(authorization[4:].strip())


@app.get("/health")
def health():
    return {
        "ok": True,
        "service": "minidrama-api"
    }


@app.get("/me")
def me(authorization: str = Header(default="")):
    user = get_user(authorization)

    return {
        "ok": True,
        "user": {
            "id": user.get("id"),
            "first_name": user.get("first_name"),
            "last_name": user.get("last_name"),
            "username": user.get("username"),
            "language_code": user.get("language_code")
        }
    }
