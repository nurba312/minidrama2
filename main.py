
import os
import hmac
import hashlib
import json
import time
import logging
from datetime import datetime, timedelta, timezone

from uuid import UUID
from urllib.parse import parse_qsl

from fastapi import (
    FastAPI,
    Header,
    HTTPException,
    Depends
)
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from supabase import create_client, Client


logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("minidrama")

app = FastAPI(
    title="MiniDrama API",
    version="0.4.0"
)

BOT_TOKEN = os.getenv("BOT_TOKEN", "")
SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_SERVICE_ROLE_KEY = os.getenv(
    "SUPABASE_SERVICE_ROLE_KEY", ""
)

OWNER_TELEGRAM_ID = os.getenv(
    "OWNER_TELEGRAM_ID", ""
).strip()

ADMIN_TELEGRAM_IDS = {
    item.strip()
    for item in os.getenv(
        "ADMIN_TELEGRAM_IDS", ""
    ).split(",")
    if item.strip()
}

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


def get_supabase() -> Client:
    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(
            status_code=503,
            detail="Supabase configuration is missing"
        )

    return create_client(
        SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY
    )


# TELEGRAM AUTHENTICATION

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

    if not hmac.compare_digest(
        calculated_hash,
        received_hash
    ):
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


def get_telegram_user(
    authorization: str = Header(default="")
):
    if not authorization.startswith("tma "):
        raise HTTPException(
            status_code=401,
            detail="Telegram authorization required"
        )

    init_data = authorization[4:].strip()

    return validate_telegram_init_data(init_data)


# ADMIN ACCESS CONTROL

def get_admin_user(
    user: dict = Depends(get_telegram_user)
):
    user_id = str(user["id"])

    if not OWNER_TELEGRAM_ID:
        raise HTTPException(
            status_code=503,
            detail="Owner configuration is missing"
        )

    if user_id == OWNER_TELEGRAM_ID:
        return {
            "id": user_id,
            "name": "A.N",
            "role": "owner",
            "permissions": ["all"]
        }

    if user_id in ADMIN_TELEGRAM_IDS:
        return {
            "id": user_id,
            "name": user.get("first_name", "Admin"),
            "role": "admin",
            "permissions": [
                "series.read",
                "series.create",
                "series.update",
                "episodes.read",
                "episodes.create",
                "episodes.update"
            ]
        }

    raise HTTPException(
        status_code=403,
        detail="Administrator access denied"
    )


@app.get("/admin/me")
def admin_me(
    admin: dict = Depends(get_admin_user)
):
    return {
        "ok": True,
        "admin": admin
    }


# PREMIUM SUBSCRIPTIONS

@app.get("/premium/me")
def premium_me(user: dict = Depends(get_telegram_user)):
    """Return the authenticated user's current Premium entitlement."""
    db = get_supabase()
    user_id = str(user["id"])
    now = datetime.now(timezone.utc).isoformat()

    try:
        result = (
            db.table("user_subscriptions")
            .select("id,plan_code,status,started_at,expires_at")
            .eq("telegram_user_id", user_id)
            .eq("status", "active")
            .gt("expires_at", now)
            .order("expires_at", desc=True)
            .limit(1)
            .execute()
        )
        subscription = result.data[0] if result.data else None
        return {
            "ok": True,
            "is_premium": subscription is not None,
            "subscription": subscription
        }
    except Exception:
        logger.exception("Premium status lookup failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to load Premium status"
        )


@app.get("/admin/premium")
def admin_premium(admin: dict = Depends(get_admin_user)):
    """Owner-only overview of subscriptions and recent payment records."""
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")

    db = get_supabase()
    now = datetime.now(timezone.utc).isoformat()

    try:
        subscriptions_result = (
            db.table("user_subscriptions")
            .select("id,telegram_user_id,plan_code,status,started_at,expires_at,payment_provider,total_amount,currency,granted_by,created_at")
            .order("created_at", desc=True)
            .limit(500)
            .execute()
        )
        payments_result = (
            db.table("subscription_payments")
            .select("id,telegram_user_id,subscription_id,plan_code,provider,provider_payment_charge_id,amount,currency,status,paid_at")
            .order("paid_at", desc=True)
            .limit(200)
            .execute()
        )
        subscriptions = subscriptions_result.data or []
        active_count = sum(
            1 for item in subscriptions
            if item.get("status") == "active"
            and item.get("expires_at")
            and item["expires_at"] > now
        )
        return {
            "ok": True,
            "active_subscribers": active_count,
            "subscriptions": subscriptions,
            "payments": payments_result.data or []
        }
    except Exception:
        logger.exception("Admin Premium overview failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to load Premium management"
        )


# AD MANAGEMENT: READ-ONLY ADMIN VIEWS

@app.get("/admin/ads/settings")
def admin_get_ad_settings(admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")

    db = get_supabase()
    try:
        result = (
            db.table("ad_settings")
            .select("id,enabled,placement,frequency_episodes,updated_at,updated_by")
            .eq("id", 1)
            .limit(1)
            .execute()
        )
        return {"ok": True, "settings": result.data[0] if result.data else None}
    except Exception:
        logger.exception("Ad settings lookup failed")
        raise HTTPException(status_code=500, detail="Unable to load ad settings")


@app.get("/admin/ads/creatives")
def admin_list_ad_creatives(admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")

    db = get_supabase()
    try:
        result = (
            db.table("ad_creatives")
            .select("id,title,video_url,click_url,status,priority,starts_at,ends_at,created_at,updated_at,created_by")
            .order("priority", desc=True)
            .order("created_at", desc=True)
            .limit(300)
            .execute()
        )
        return {"ok": True, "creatives": result.data or []}
    except Exception:
        logger.exception("Ad creative list failed")
        raise HTTPException(status_code=500, detail="Unable to load ad creatives")


@app.get("/admin/ads/analytics")
def admin_ad_analytics(admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")

    db = get_supabase()
    try:
        result = (
            db.table("ad_impressions")
            .select("id,ad_id,telegram_user_id,series_id,episode_number,shown_at")
            .order("shown_at", desc=True)
            .limit(1000)
            .execute()
        )
        return {"ok": True, "impressions": result.data or []}
    except Exception:
        logger.exception("Ad analytics lookup failed")
        raise HTTPException(status_code=500, detail="Unable to load ad analytics")


# HEALTH

@app.get("/health")
def health():
    return {
        "ok": True,
        "service": "minidrama-api",
        "version": "0.4.0"
    }


# USER PROFILE

@app.get("/me")
def me(user: dict = Depends(get_telegram_user)):
    return {
        "ok": True,
        "user": user
    }


@app.get("/telegram/me")
def telegram_me(
    user: dict = Depends(get_telegram_user)
):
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


# FAVORITES

class FavoriteRequest(BaseModel):
    series_id: UUID


@app.get("/favorites")
def get_favorites(
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    user_id = str(user["id"])

    try:
        result = (
            db.table("favorites")
            .select("series_id")
            .eq("user_id", user_id)
            .execute()
        )

        favorites = [
            str(item["series_id"])
            for item in (result.data or [])
        ]

        return {
            "ok": True,
            "favorites": favorites
        }

    except Exception:
        logger.exception("Favorites loading failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to load favorites"
        )


@app.post("/favorites")
def add_favorite(
    request: FavoriteRequest,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    user_id = str(user["id"])
    series_id = str(request.series_id)

    try:
        existing = (
            db.table("favorites")
            .select("id")
            .eq("user_id", user_id)
            .eq("series_id", series_id)
            .limit(1)
            .execute()
        )

        if existing.data:
            return {
                "ok": True,
                "message": "Already in favorites"
            }

        db.table("favorites").insert({
            "user_id": user_id,
            "series_id": series_id
        }).execute()

        return {
            "ok": True,
            "message": "Added to favorites"
        }

    except Exception:
        logger.exception("Favorite insertion failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to save favorite"
        )


@app.delete("/favorites/{series_id}")
def remove_favorite(
    series_id: UUID,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    user_id = str(user["id"])

    try:
        db.table("favorites").delete().eq(
            "user_id", user_id
        ).eq(
            "series_id", str(series_id)
        ).execute()

        return {
            "ok": True,
            "message": "Removed from favorites"
        }

    except Exception:
        logger.exception("Favorite deletion failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to remove favorite"
        )


# CATALOG

@app.get("/catalog")
def catalog():
    return {
        "items": [],
        "note": "Connect your licensed catalog database."
    }


@app.get("/catalog/popular")
def popular_catalog():
    """Return anonymous aggregate play counts for the last seven days."""
    db = get_supabase()
    since = datetime.now(timezone.utc) - timedelta(days=7)

    try:
        result = (
            db.table("video_play_events")
            .select("series_id")
            .gte("started_at", since.isoformat())
            .limit(10000)
            .execute()
        )

        counts = {}
        for item in result.data or []:
            series_id = str(item["series_id"])
            counts[series_id] = counts.get(series_id, 0) + 1

        items = [
            {"series_id": series_id, "play_count": count}
            for series_id, count in counts.items()
        ]
        items.sort(key=lambda item: item["play_count"], reverse=True)

        return {"ok": True, "items": items[:20], "period_days": 7}

    except Exception:
        logger.exception("Popular catalog loading failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to load popular series"
        )


class VideoPlayEventRequest(BaseModel):
    series_id: UUID
    episode_number: int


@app.post("/video-play-events")
def record_video_play_event(
    payload: VideoPlayEventRequest,
    user: dict = Depends(get_telegram_user)
):
    if payload.episode_number < 1:
        raise HTTPException(status_code=422, detail="Invalid episode number")

    db = get_supabase()
    try:
        db.table("video_play_events").insert({
            "user_id": str(user["id"]),
            "series_id": str(payload.series_id),
            "episode_number": payload.episode_number
        }).execute()
        return {"ok": True}
    except Exception:
        logger.exception("Video play event recording failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to record video play event"
        )


# WATCH HISTORY

@app.post("/watch-history")
def save_watch_history(
    payload: dict,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    user_id = str(user["id"])

    try:
        series_id = str(payload["series_id"])
        episode_number = int(payload["episode_number"])
        progress_seconds = max(
            0, int(payload["progress_seconds"])
        )

        db.table("watch_history").upsert(
            {
                "user_id": user_id,
                "series_id": series_id,
                "episode_number": episode_number,
                "progress_seconds": progress_seconds,
                "created_at": datetime.now(timezone.utc).isoformat()
            },
            on_conflict="user_id,series_id,episode_number"
        ).execute()

        return {"ok": True}

    except Exception:
        logger.exception("Watch history save error")
        raise HTTPException(
            status_code=500,
            detail="Unable to save watch history"
        )


@app.get("/watch-history")
def list_watch_history(user: dict = Depends(get_telegram_user)):
    db = get_supabase()
    user_id = str(user["id"])

    try:
        history_result = (
            db.table("watch_history")
            .select("series_id,episode_number,progress_seconds,created_at")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .limit(12)
            .execute()
        )
        history = history_result.data or []
        series_ids = list({str(item["series_id"]) for item in history})

        if not series_ids:
            return {"ok": True, "items": []}

        series_result = (
            db.table("series")
            .select("id,title,poster_url,genre,episodes_count,rating")
            .in_("id", series_ids)
            .execute()
        )
        series_by_id = {str(item["id"]): item for item in (series_result.data or [])}

        items = []
        for entry in history:
            series_item = series_by_id.get(str(entry["series_id"]))
            if not series_item:
                continue
            items.append({
                "series_id": str(entry["series_id"]),
                "episode_number": entry["episode_number"],
                "progress_seconds": entry["progress_seconds"] or 0,
                "created_at": entry["created_at"],
                "series": series_item
            })

        return {"ok": True, "items": items}
    except Exception:
        logger.exception("Watch history list loading failed")
        raise HTTPException(status_code=500, detail="Unable to load watch history")


@app.get("/watch-history/{series_id}/{episode_number}")
def get_watch_history(
    series_id: UUID,
    episode_number: int,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    user_id = str(user["id"])

    try:
        result = (
            db.table("watch_history")
            .select("progress_seconds")
            .eq("user_id", user_id)
            .eq("series_id", str(series_id))
            .eq("episode_number", episode_number)
            .limit(1)
            .execute()
        )

        progress = 0

        if result.data:
            progress = result.data[0]["progress_seconds"] or 0

        return {
            "ok": True,
            "progress_seconds": progress
        }

    except Exception:
        logger.exception("Watch history loading error")
        raise HTTPException(
            status_code=500,
            detail="Unable to load watch history"
        )
