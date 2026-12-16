
import os
import hmac
import hashlib
import json
import time

from urllib.parse import parse_qsl
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware


app = FastAPI(
    title="MiniDrama API",
    version="0.2.0"
)

BOT_TOKEN = os.getenv("BOT_TOKEN", "")

MAX_AUTH_AGE_SECONDS = 86400
MAX_FUTURE_SECONDS = 30
MAX_INIT_DATA_LENGTH = 16000

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "https://minidrama2-ashen.vercel.app,http://localhost:5173"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


def validate_telegram_init_data(init_data: str):
    if not BOT_TOKEN:
        raise HTTPException(
            status_code=503,
            detail="Server is missing BOT_TOKEN"
        )

    if not init_data or len(init_data) > MAX_INIT_DATA_LENGTH:
        raise HTTPException(
            status_code=401,
            detail="Invalid Telegram initData"
        )

    try:
        pairs = parse_qsl(
            init_data,
            keep_blank_values=True,
            strict_parsing=True
        )

        # Reject duplicate parameters.
        if len(dict(pairs)) != len(pairs):
            raise HTTPException(
                status_code=401,
                detail="Duplicate Telegram parameters"
            )

        values = dict(pairs)

    except ValueError:
        raise HTTPException(
            status_code=401,
            detail="Malformed Telegram initData"
        )

    received_hash = values.pop("hash", None)

    if not received_hash:
        raise HTTPException(
            status_code=401,
            detail="Missing Telegram signature"
        )

    data_check_string = "\n".join(
        f"{key}={value}"
        for key, value in sorted(values.items())
    )

    secret_key = hmac.new(
        b"WebAppData",
        BOT_TOKEN.encode("utf-8"),
        hashlib.sha256
    ).digest()

    calculated_hash = hmac.new(
        secret_key,
        data_check_string.encode("utf-8"),
        hashlib.sha256
    ).hexdigest()

    if not hmac.compare_digest(calculated_hash, received_hash):
        raise HTTPException(
            status_code=401,
            detail="Invalid Telegram signature"
        )

    try:
        auth_date = int(values.get("auth_date", "0"))
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid authentication date"
        )

    current_time = int(time.time())

    if auth_date <= 0:
        raise HTTPException(
            status_code=401,
            detail="Missing authentication date"
        )

    if current_time - auth_date > MAX_AUTH_AGE_SECONDS:
        raise HTTPException(
            status_code=401,
            detail="Telegram session expired"
        )

    if auth_date - current_time > MAX_FUTURE_SECONDS:
        raise HTTPException(
            status_code=401,
            detail="Invalid authentication date"
        )

    try:
        user = json.loads(values.get("user", "{}"))
    except (json.JSONDecodeError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid Telegram user data"
        )

    if not isinstance(user, dict) or not user.get("id"):
        raise HTTPException(
            status_code=401,
            detail="Telegram user ID is missing"
        )

    return user


def get_telegram_user(authorization: str = Header(default="")):
    if not authorization.startswith("tma "):
        raise HTTPException(
            status_code=401,
            detail="Send Authorization: tma <initData>"
        )

    init_data = authorization[4:].strip()

    return validate_telegram_init_data(init_data)


@app.get("/health")
def health():
    return {
        "ok": True,
        "service": "minidrama-api",
        "version": "0.2.0"
    }


@app.get("/me")
def me(user: dict = Header(default=None)):
    raise HTTPException(
        status_code=401,
        detail="Use the Telegram authorization endpoint"
    )


@app.get("/telegram/me")
def telegram_me(
    authorization: str = Header(default="")
):
    user = get_telegram_user(authorization)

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


@app.get("/catalog")
def catalog():
    return {
        "items": [],
        "note": "Connect your licensed catalog database."
    }
