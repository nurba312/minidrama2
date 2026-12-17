
import os
import hmac
import hashlib
import json
import time
import urllib.request
import urllib.error

from urllib.parse import parse_qsl, urlencode

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel


app = FastAPI(
    title="MiniDrama API",
    version="0.3.0"
)

BOT_TOKEN = os.getenv("BOT_TOKEN", "")

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_SERVICE_ROLE_KEY = os.getenv(
    "SUPABASE_SERVICE_ROLE_KEY", ""
)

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
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


class FavoriteRequest(BaseModel):
    series_id: str


# Telegram authentication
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

    return validate_telegram_init_data(
        authorization[4:].strip()
    )


# Supabase REST connection
def supabase_request(method, path, payload=None):
    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(
            status_code=503,
            detail="Supabase server configuration is missing"
        )

    url = f"{SUPABASE_URL}/rest/v1/{path}"

    headers = {
        "apikey": SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": "application/json",
        "Accept": "application/json"
    }

    if method == "POST":
        headers["Prefer"] = "return=representation"

    body = None

    if payload is not None:
        body = json.dumps(payload).encode("utf-8")

    request = urllib.request.Request(
        url,
        data=body,
        headers=headers,
        method=method
    )

    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            result = response.read()

            if not result:
                return []

            return json.loads(result.decode("utf-8"))

    except urllib.error.HTTPError as error:
        details = error.read().decode("utf-8", errors="replace")
        print("Supabase HTTP error:", error.code, details)

        raise HTTPException(
            status_code=502,
            detail="Supabase database request failed"
        )

    except (urllib.error.URLError, TimeoutError) as error:
        print("Supabase connection error:", str(error))

        raise HTTPException(
            status_code=502,
            detail="Unable to connect to Supabase"
        )


# Health check
@app.get("/health")
def health():
    return {
        "ok": True,
        "service": "minidrama-api",
        "version": "0.3.0"
    }


# Telegram account
@app.get("/me")
def me(authorization: str = Header(default="")):
    user = get_telegram_user(authorization)

    return {
        "ok": True,
        "user": user
    }


@app.get("/telegram/me")
def telegram_me(authorization: str = Header(default="")):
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


# Get user's favorites
@app.get("/favorites")
def get_favorites(
    authorization: str = Header(default="")
):
    user = get_telegram_user(authorization)
    user_id = str(user["id"])

    path = (
        "favorites?"
        + urlencode({
            "select": "series_id",
            "user_id": f"eq.{user_id}",
            "order": "created_at.desc"
        })
    )

    favorites = supabase_request("GET", path)

    return {
        "ok": True,
        "favorites": favorites
    }


# Add favorite
@app.post("/favorites")
def add_favorite(
    request: FavoriteRequest,
    authorization: str = Header(default="")
):
    user = get_telegram_user(authorization)
    user_id = str(user["id"])
    series_id = request.series_id.strip()

    if not series_id:
        raise HTTPException(
            status_code=400,
            detail="series_id is required"
        )

    # Check whether it already exists
    check_path = (
        "favorites?"
        + urlencode({
            "select": "id",
            "user_id": f"eq.{user_id}",
            "series_id": f"eq.{series_id}"
        })
    )

    existing = supabase_request("GET", check_path)

    if existing:
        return {
            "ok": True,
            "message": "Already in favorites"
        }

    supabase_request(
        "POST",
        "favorites",
        {
            "user_id": user_id,
            "series_id": series_id
        }
    )

    return {
        "ok": True,
        "message": "Added to favorites"
    }


# Remove favorite
@app.delete("/favorites/{series_id}")
def remove_favorite(
    series_id: str,
    authorization: str = Header(default="")
):
    user = get_telegram_user(authorization)
    user_id = str(user["id"])

    path = (
        "favorites?"
        + urlencode({
            "user_id": f"eq.{user_id}",
            "series_id": f"eq.{series_id}"
        })
    )

    supabase_request("DELETE", path)

    return {
        "ok": True,
        "message": "Removed from favorites"
    }


# Catalog placeholder
@app.get("/catalog")
def catalog():
    return {
        "items": [],
        "note": "Connect your licensed catalog database."
    }
