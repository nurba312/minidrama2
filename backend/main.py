import os
import hmac
import hashlib
import json
import time
import logging
import urllib.request
import urllib.error
from datetime import datetime, timezone
from uuid import UUID, uuid4
from urllib.parse import parse_qsl, urlparse, unquote
from fastapi import FastAPI, Header, HTTPException, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from supabase import create_client, Client
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("minidrama")
app = FastAPI(
    title="MiniDrama API",
    version="0.7.0"
)
# CONFIGURATION
BOT_TOKEN = os.getenv("BOT_TOKEN", "")
SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_SERVICE_ROLE_KEY = os.getenv(
    "SUPABASE_SERVICE_ROLE_KEY", ""
)
OWNER_TELEGRAM_ID = os.getenv(
    "OWNER_TELEGRAM_ID", ""
).strip()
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
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
# SUPABASE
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
def get_owner_user(
    user: dict = Depends(get_telegram_user)
):
    user_id = str(user["id"])
    if not OWNER_TELEGRAM_ID:
        raise HTTPException(
            status_code=503,
            detail="Owner configuration is missing"
        )
    if user_id != OWNER_TELEGRAM_ID:
        raise HTTPException(
            status_code=403,
            detail="Owner access required"
        )
    return {
        "id": user_id,
        "name": "A.N",
        "role": "owner",
        "permissions": ["all"]
    }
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
    db = get_supabase()
    try:
        result = (
            db.table("admin_users")
            .select("telegram_id, display_name, role")
            .eq("telegram_id", user_id)
            .eq("role", "admin")
            .limit(1)
            .execute()
        )
        if not result.data:
            raise HTTPException(
                status_code=403,
                detail="Administrator access denied"
            )
        admin_record = result.data[0]
        return {
            "id": user_id,
            "name": admin_record.get("display_name") or user.get(
                "first_name", "Admin"
            ),
            "role": "admin",
            "permissions": [
                "series.read",
                "series.create",
                "series.update",
                "episodes.read",
                "episodes.create",
                "episodes.update",
                "announcements.read",
                "announcements.create",
                "announcements.update",
                "announcements.publish",
                "announcements.delete"
            ]
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Admin verification failed")
        raise HTTPException(
            status_code=503,
            detail="Unable to verify administrator access"
        )
@app.get("/admin/me")
def admin_me(
    admin: dict = Depends(get_admin_user)
):
    return {
        "ok": True,
        "admin": admin
    }


# ADSGRAM / AD MANAGEMENT
class AdSettingsUpdate(BaseModel):
    enabled: bool
    frequency_episodes: int
    daily_limit_per_user: int


class AdCreativeCreate(BaseModel):
    title: str
    video_url: str
    click_url: str | None = None
    priority: int = 0
    target_region_codes: list[str] = []
    target_country_codes: list[str] = []


class AdCreativeStatusUpdate(BaseModel):
    status: str


class AdsgramImpressionRequest(BaseModel):
    series_id: UUID
    episode_number: int


@app.post("/adsgram/impressions")
def record_adsgram_impression(
    payload: AdsgramImpressionRequest,
    request: Request,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    user_id = str(user["id"])
    try:
        settings_result = (
            db.table("ad_settings")
            .select("enabled, frequency_episodes, daily_limit_per_user")
            .eq("id", 1)
            .limit(1)
            .execute()
        )
        settings = settings_result.data[0] if settings_result.data else None
        if not settings or not settings.get("enabled"):
            return {"ok": True, "status": "ads_disabled"}

        now = datetime.now(timezone.utc).isoformat()
        premium_result = (
            db.table("user_subscriptions")
            .select("id")
            .eq("telegram_user_id", user_id)
            .eq("status", "active")
            .gt("expires_at", now)
            .limit(1)
            .execute()
        )
        if premium_result.data:
            return {"ok": True, "status": "premium_bypass"}

        episode_result = (
            db.table("episodes")
            .select("id")
            .eq("series_id", str(payload.series_id))
            .eq("episode_number", payload.episode_number)
            .limit(1)
            .execute()
        )
        if not episode_result.data:
            raise HTTPException(status_code=404, detail="Episode not found")

        rpc_result = db.rpc("record_ad_impression_once", {
            "p_ad_id": None,
            "p_telegram_user_id": user_id,
            "p_series_id": str(payload.series_id),
            "p_episode_number": payload.episode_number,
            "p_frequency_episodes": int(settings.get("frequency_episodes") or 3),
            "p_daily_limit": int(settings.get("daily_limit_per_user") or 5),
            "p_shown_at": now
        }).execute()
        status = rpc_result.data if isinstance(rpc_result.data, str) else "recorded"
        return {"ok": True, "status": status}
    except HTTPException:
        raise
    except Exception:
        logger.exception("AdsGram impression recording failed")
        raise HTTPException(status_code=500, detail="Unable to record AdsGram impression")


@app.get("/admin/ads/settings")
def admin_get_ad_settings(admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    db = get_supabase()
    try:
        result = db.table("ad_settings").select("*").eq("id", 1).limit(1).execute()
        settings = result.data[0] if result.data else {
            "id": 1, "enabled": False, "placement": "between_episodes",
            "frequency_episodes": 3, "daily_limit_per_user": 5
        }
        return {"ok": True, "settings": settings}
    except Exception:
        logger.exception("Ad settings lookup failed")
        raise HTTPException(status_code=500, detail="Unable to load ad settings")


@app.put("/admin/ads/settings")
def admin_update_ad_settings(payload: AdSettingsUpdate, admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    if payload.frequency_episodes < 1 or payload.frequency_episodes > 20:
        raise HTTPException(status_code=422, detail="Frequency must be between 1 and 20")
    if payload.daily_limit_per_user < 1 or payload.daily_limit_per_user > 100:
        raise HTTPException(status_code=422, detail="Daily limit must be between 1 and 100")
    db = get_supabase()
    row = {
        "id": 1, "enabled": payload.enabled, "placement": "between_episodes",
        "frequency_episodes": payload.frequency_episodes,
        "daily_limit_per_user": payload.daily_limit_per_user,
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "updated_by": admin["id"]
    }
    try:
        db.table("ad_settings").upsert(row, on_conflict="id").execute()
        return {"ok": True, "settings": row}
    except Exception:
        logger.exception("Ad settings update failed")
        raise HTTPException(status_code=500, detail="Unable to save ad settings")


@app.get("/admin/ads/creatives")
def admin_list_ad_creatives(admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    db = get_supabase()
    try:
        result = db.table("ad_creatives").select("*").order("priority", desc=True).order("created_at", desc=True).execute()
        return {"ok": True, "creatives": result.data or []}
    except Exception:
        logger.exception("Ad creative list failed")
        raise HTTPException(status_code=500, detail="Unable to load ad creatives")


@app.post("/admin/ads/creatives")
def admin_create_ad_creative(payload: AdCreativeCreate, admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    title = payload.title.strip()
    video_url = payload.video_url.strip()
    if not title or len(title) > 200 or not video_url.startswith(("https://", "http://")):
        raise HTTPException(status_code=422, detail="Enter a title and a valid video URL")
    if payload.click_url and not payload.click_url.startswith(("https://", "http://")):
        raise HTTPException(status_code=422, detail="Click URL must use HTTP or HTTPS")
    db = get_supabase()
    row = {
        "title": title, "video_url": video_url, "click_url": payload.click_url,
        "status": "draft", "priority": max(-1000, min(1000, payload.priority)),
        "target_region_codes": [v.strip() for v in payload.target_region_codes if v.strip()],
        "target_country_codes": [v.strip().upper() for v in payload.target_country_codes if v.strip()],
        "created_by": admin["id"]
    }
    try:
        result = db.table("ad_creatives").insert(row).execute()
        return {"ok": True, "creative": result.data[0] if result.data else None}
    except Exception:
        logger.exception("Ad creative creation failed")
        raise HTTPException(status_code=500, detail="Unable to create ad creative")


@app.patch("/admin/ads/creatives/{creative_id}")
def admin_update_ad_creative(creative_id: int, payload: AdCreativeStatusUpdate, admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    if payload.status not in ("draft", "active", "paused"):
        raise HTTPException(status_code=422, detail="Unsupported ad creative status")
    db = get_supabase()
    try:
        result = db.table("ad_creatives").update({
            "status": payload.status, "updated_at": datetime.now(timezone.utc).isoformat()
        }).eq("id", creative_id).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Ad creative not found")
        return {"ok": True, "creative": result.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Ad creative status update failed")
        raise HTTPException(status_code=500, detail="Unable to update ad creative")


@app.delete("/admin/ads/creatives/{creative_id}")
def admin_delete_ad_creative(creative_id: int, admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    db = get_supabase()
    try:
        result = db.table("ad_creatives").delete().eq("id", creative_id).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Ad creative not found")
        return {"ok": True}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Ad creative deletion failed")
        raise HTTPException(status_code=500, detail="Unable to delete ad creative")


@app.get("/admin/ads/analytics")
def admin_ad_analytics(admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    db = get_supabase()
    try:
        result = db.table("ad_impressions").select("*").order("shown_at", desc=True).limit(500).execute()
        impressions = result.data or []
        return {
            "ok": True, "impressions": impressions,
            "summary": {"total_impressions": len(impressions), "note": "Showing the latest 500 recorded impressions."}
        }
    except Exception:
        logger.exception("Ad analytics lookup failed")
        raise HTTPException(status_code=500, detail="Unable to load ad analytics")


# PARTNER TEAM SELF-SERVICE
class PartnerTeamMemberCreateRequest(BaseModel):
    telegram_user_id: str
    member_role: str = "editor"


class PartnerTeamMemberUpdateRequest(BaseModel):
    member_role: str | None = None
    status: str | None = None


def require_partner_owner(db: Client, partner_id: str, telegram_user_id: str):
    role = get_active_partner_context(db, partner_id, telegram_user_id)
    if role != "owner":
        raise HTTPException(status_code=403, detail="Only the partner owner can manage team members")
    return role


@app.get("/partner/{partner_id}/audit-log")
def partner_get_audit_log(
    partner_id: UUID,
    user: dict = Depends(get_telegram_user)
):
    partner_uuid = str(partner_id)
    db = get_supabase()
    try:
        require_partner_owner(db, partner_uuid, str(user["id"]))
        result = (
            db.table("admin_audit_logs")
            .select("id, actor_telegram_id, target_telegram_id, action, details, created_at")
            .contains("details", {"partner_id": partner_uuid})
            .order("created_at", desc=True)
            .limit(100)
            .execute()
        )
        return {
            "ok": True,
            "partner_id": partner_uuid,
            "events": result.data or []
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner audit log loading failed")
        raise HTTPException(status_code=500, detail="Unable to load partner activity")


@app.get("/partner/{partner_id}/members")
def partner_list_team_members(
    partner_id: UUID,
    user: dict = Depends(get_telegram_user)
):
    partner_uuid = str(partner_id)
    db = get_supabase()
    try:
        require_partner_owner(db, partner_uuid, str(user["id"]))
        result = (
            db.table("partner_members")
            .select("telegram_user_id, member_role, status, created_at, invited_by")
            .eq("partner_id", partner_uuid)
            .order("created_at", desc=True)
            .execute()
        )
        return {"ok": True, "members": result.data or []}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner team list loading failed")
        raise HTTPException(status_code=500, detail="Unable to load partner team")


@app.post("/partner/{partner_id}/members")
def partner_invite_team_member(
    partner_id: UUID,
    payload: PartnerTeamMemberCreateRequest,
    user: dict = Depends(get_telegram_user)
):
    partner_uuid = str(partner_id)
    actor_id = str(user["id"])
    telegram_user_id = (payload.telegram_user_id or "").strip()
    member_role = (payload.member_role or "").strip().lower()
    if not telegram_user_id.isdigit() or len(telegram_user_id) > 20:
        raise HTTPException(status_code=400, detail="Invalid Telegram ID")
    if telegram_user_id == actor_id:
        raise HTTPException(status_code=409, detail="You are already the owner of this partner account")
    if member_role not in {"manager", "editor", "analyst"}:
        raise HTTPException(status_code=400, detail="Invalid partner member role")

    db = get_supabase()
    try:
        require_partner_owner(db, partner_uuid, actor_id)
        partner = (
            db.table("partner_profiles")
            .select("id, status")
            .eq("id", partner_uuid)
            .limit(1)
            .execute()
        )
        if not partner.data or partner.data[0].get("status") != "active":
            raise HTTPException(status_code=409, detail="Partner account is not active")
        existing = (
            db.table("partner_members")
            .select("id")
            .eq("partner_id", partner_uuid)
            .eq("telegram_user_id", telegram_user_id)
            .limit(1)
            .execute()
        )
        if existing.data:
            raise HTTPException(status_code=409, detail="This user is already on the team")
        created = db.table("partner_members").insert({
            "partner_id": partner_uuid,
            "telegram_user_id": telegram_user_id,
            "member_role": member_role,
            "status": "invited",
            "invited_by": actor_id
        }).execute()
        if not created.data:
            raise HTTPException(status_code=500, detail="Unable to invite team member")
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": actor_id,
            "action": "partner_member_invited_by_owner",
            "target_telegram_id": telegram_user_id,
            "details": {"partner_id": partner_uuid, "member_role": member_role}
        }).execute()
        return {"ok": True, "member": created.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner team invitation failed")
        raise HTTPException(status_code=500, detail="Unable to invite team member")


@app.patch("/partner/{partner_id}/members/{telegram_user_id}")
def partner_update_team_member(
    partner_id: UUID,
    telegram_user_id: str,
    payload: PartnerTeamMemberUpdateRequest,
    user: dict = Depends(get_telegram_user)
):
    partner_uuid = str(partner_id)
    actor_id = str(user["id"])
    if not telegram_user_id.isdigit() or len(telegram_user_id) > 20:
        raise HTTPException(status_code=400, detail="Invalid Telegram ID")
    updates = {}
    if payload.member_role is not None:
        role = payload.member_role.strip().lower()
        if role not in {"manager", "editor", "analyst"}:
            raise HTTPException(status_code=400, detail="Invalid partner member role")
        updates["member_role"] = role
    if payload.status is not None:
        status = payload.status.strip().lower()
        if status not in {"active", "invited", "disabled"}:
            raise HTTPException(status_code=400, detail="Invalid partner member status")
        updates["status"] = status
    if not updates:
        raise HTTPException(status_code=400, detail="Provide a role or status change")

    db = get_supabase()
    try:
        require_partner_owner(db, partner_uuid, actor_id)
        existing = (
            db.table("partner_members")
            .select("member_role, status")
            .eq("partner_id", partner_uuid)
            .eq("telegram_user_id", telegram_user_id)
            .limit(1)
            .execute()
        )
        if not existing.data:
            raise HTTPException(status_code=404, detail="Team member not found")
        if existing.data[0].get("member_role") == "owner":
            raise HTTPException(status_code=403, detail="The partner owner's access cannot be changed")
        updated = (
            db.table("partner_members")
            .update(updates)
            .eq("partner_id", partner_uuid)
            .eq("telegram_user_id", telegram_user_id)
            .execute()
        )
        if not updated.data:
            raise HTTPException(status_code=500, detail="Unable to update team member")
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": actor_id,
            "action": "partner_member_updated_by_owner",
            "target_telegram_id": telegram_user_id,
            "details": {
                "partner_id": partner_uuid,
                "changes": updates,
                "previous_role": existing.data[0].get("member_role"),
                "previous_status": existing.data[0].get("status")
            }
        }).execute()
        return {"ok": True, "member": updated.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner team member update failed")
        raise HTTPException(status_code=500, detail="Unable to update team member")


# PARTNER ACCESS
class PartnerApplicationRequest(BaseModel):
    display_name: str
    partner_type: str
    legal_name: str | None = None
    contact_email: str | None = None
    country_code: str | None = None


def get_partner_memberships(db: Client, telegram_user_id: str):
    result = (
        db.table("partner_members")
        .select("id, partner_id, member_role, status")
        .eq("telegram_user_id", telegram_user_id)
        .in_("status", ["active", "invited"])
        .order("created_at", desc=True)
        .limit(20)
        .execute()
    )
    return result.data or []


@app.get("/partner/series")
def list_partner_series(
    partner_id: UUID,
    user: dict = Depends(get_telegram_user)
):
    telegram_user_id = str(user["id"])
    partner_uuid = str(partner_id)
    db = get_supabase()
    try:
        membership = (
            db.table("partner_members")
            .select("id, member_role, status")
            .eq("partner_id", partner_uuid)
            .eq("telegram_user_id", telegram_user_id)
            .eq("status", "active")
            .limit(1)
            .execute()
        )
        if not membership.data:
            raise HTTPException(status_code=403, detail="Active partner membership required")

        profile = (
            db.table("partner_profiles")
            .select("id, status")
            .eq("id", partner_uuid)
            .limit(1)
            .execute()
        )
        if not profile.data or profile.data[0].get("status") != "active":
            raise HTTPException(status_code=403, detail="Partner account is not active")

        result = (
            db.table("series")
            .select("*")
            .eq("partner_id", partner_uuid)
            .order("created_at", desc=True)
            .execute()
        )
        return {
            "ok": True,
            "partner_id": partner_uuid,
            "series": result.data or []
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner series list loading failed")
        raise HTTPException(status_code=500, detail="Unable to load partner series")


@app.get("/partner/me")
def partner_me(user: dict = Depends(get_telegram_user)):
    db = get_supabase()
    telegram_user_id = str(user["id"])
    try:
        memberships = get_partner_memberships(db, telegram_user_id)
        partners = []
        for membership in memberships:
            profile_result = (
                db.table("partner_profiles")
                .select("id, display_name, partner_type, status, country_code, created_at, approved_at")
                .eq("id", membership["partner_id"])
                .limit(1)
                .execute()
            )
            if not profile_result.data:
                continue
            profile = profile_result.data[0]
            partners.append({
                "partner": profile,
                "membership": {
                    "role": membership["member_role"],
                    "status": membership["status"]
                }
            })
        active = [
            item for item in partners
            if item["partner"].get("status") == "active"
            and item["membership"].get("status") == "active"
        ]
        invitations = [
            item for item in partners
            if item["membership"].get("status") == "invited"
            and item["partner"].get("status") not in ("blocked", "rejected")
        ]
        pending = [
            item for item in partners
            if item["membership"].get("role") == "owner"
            and item["partner"].get("status") == "pending"
        ]
        return {
            "ok": True,
            "is_partner": bool(active),
            "partners": active,
            "invitations": invitations,
            "applications": pending
        }
    except Exception:
        logger.exception("Partner access lookup failed")
        raise HTTPException(status_code=503, detail="Unable to verify partner access")


@app.post("/partner/invitations/{partner_id}/accept")
def accept_partner_invitation(
    partner_id: str,
    user: dict = Depends(get_telegram_user)
):
    try:
        partner_uuid = str(UUID(partner_id))
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="Некорректный ID партнёра")

    telegram_user_id = str(user["id"])
    db = get_supabase()
    try:
        membership_result = (
            db.table("partner_members")
            .select("id, partner_id, member_role, status")
            .eq("partner_id", partner_uuid)
            .eq("telegram_user_id", telegram_user_id)
            .limit(1)
            .execute()
        )
        if not membership_result.data:
            raise HTTPException(status_code=404, detail="Приглашение не найдено")
        membership = membership_result.data[0]
        if membership.get("status") != "invited":
            raise HTTPException(status_code=409, detail="Это приглашение уже обработано или недоступно")

        profile_result = (
            db.table("partner_profiles")
            .select("id, display_name, status")
            .eq("id", partner_uuid)
            .limit(1)
            .execute()
        )
        if not profile_result.data:
            raise HTTPException(status_code=404, detail="Партнёр не найден")
        profile = profile_result.data[0]
        if profile.get("status") in ("blocked", "rejected"):
            raise HTTPException(status_code=409, detail="Это приглашение больше недоступно")

        updated = (
            db.table("partner_members")
            .update({"status": "active"})
            .eq("partner_id", partner_uuid)
            .eq("telegram_user_id", telegram_user_id)
            .eq("status", "invited")
            .execute()
        )
        if not updated.data:
            raise HTTPException(status_code=409, detail="Не удалось принять приглашение. Обновите список приглашений.")

        try:
            db.table("admin_audit_logs").insert({
                "actor_telegram_id": telegram_user_id,
                "action": "partner_invitation_accepted",
                "target_telegram_id": telegram_user_id,
                "details": {
                    "partner_id": partner_uuid,
                    "partner_name": profile.get("display_name"),
                    "member_role": membership.get("member_role")
                }
            }).execute()
        except Exception:
            logger.exception("Partner invitation acceptance audit log failed")

        return {
            "ok": True,
            "message": "Приглашение принято",
            "partner": profile,
            "membership": {
                "role": membership.get("member_role"),
                "status": "active"
            }
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner invitation acceptance failed")
        raise HTTPException(status_code=500, detail="Не удалось принять приглашение")


@app.post("/partner/applications")
def create_partner_application(
    payload: PartnerApplicationRequest,
    user: dict = Depends(get_telegram_user)
):
    display_name = (payload.display_name or "").strip()
    partner_type = (payload.partner_type or "").strip()
    legal_name = (payload.legal_name or "").strip() or None
    contact_email = (payload.contact_email or "").strip().lower() or None
    country_code = (payload.country_code or "").strip().upper() or None

    if not display_name or len(display_name) > 120:
        raise HTTPException(status_code=400, detail="Название должно содержать от 1 до 120 символов")
    if partner_type not in ("creator", "studio", "official_partner"):
        raise HTTPException(status_code=400, detail="Некорректный тип партнёра")
    if legal_name and len(legal_name) > 160:
        raise HTTPException(status_code=400, detail="Юридическое название слишком длинное")
    if contact_email and (len(contact_email) > 254 or "@" not in contact_email):
        raise HTTPException(status_code=400, detail="Некорректный email")
    if country_code and (len(country_code) != 2 or not country_code.isalpha()):
        raise HTTPException(status_code=400, detail="Код страны должен состоять из двух букв")

    db = get_supabase()
    telegram_user_id = str(user["id"])
    try:
        existing_memberships = get_partner_memberships(db, telegram_user_id)
        for membership in existing_memberships:
            existing_profile = (
                db.table("partner_profiles")
                .select("id, status")
                .eq("id", membership["partner_id"])
                .limit(1)
                .execute()
            )
            if existing_profile.data and existing_profile.data[0].get("status") in ("pending", "active", "paused"):
                raise HTTPException(status_code=409, detail="У вас уже есть заявка или партнёрский аккаунт")

        created = db.table("partner_profiles").insert({
            "display_name": display_name,
            "partner_type": partner_type,
            "status": "pending",
            "legal_name": legal_name,
            "contact_email": contact_email,
            "country_code": country_code
        }).execute()
        if not created.data:
            raise HTTPException(status_code=500, detail="Не удалось создать заявку")
        partner_id = created.data[0]["id"]
        try:
            db.table("partner_members").insert({
                "partner_id": partner_id,
                "telegram_user_id": telegram_user_id,
                "member_role": "owner",
                "status": "active"
            }).execute()
        except Exception:
            db.table("partner_profiles").delete().eq("id", partner_id).execute()
            raise
        return {
            "ok": True,
            "application": {
                "partner_id": partner_id,
                "display_name": display_name,
                "partner_type": partner_type,
                "status": "pending"
            }
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner application creation failed")
        raise HTTPException(status_code=500, detail="Не удалось отправить заявку партнёра")


# PARTNER ADMINISTRATION
class PartnerStatusUpdateRequest(BaseModel):
    status: str
    admin_note: str | None = None


@app.get("/admin/partners")
def admin_list_partners(owner: dict = Depends(get_owner_user)):
    db = get_supabase()
    try:
        result = (
            db.table("partner_profiles")
            .select("id, display_name, partner_type, status, legal_name, contact_email, country_code, approved_at, approved_by, created_at, updated_at")
            .order("created_at", desc=True)
            .limit(200)
            .execute()
        )
        partners = result.data or []
        partner_ids = [item["id"] for item in partners]
        members_by_partner = {}
        if partner_ids:
            members_result = (
                db.table("partner_members")
                .select("partner_id, telegram_user_id, member_role, status")
                .in_("partner_id", partner_ids)
                .order("created_at", desc=True)
                .execute()
            )
            for member in (members_result.data or []):
                members_by_partner.setdefault(member["partner_id"], []).append({
                    "telegram_user_id": member["telegram_user_id"],
                    "role": member["member_role"],
                    "status": member["status"]
                })
        for partner in partners:
            partner["members"] = members_by_partner.get(partner["id"], [])
        return {"ok": True, "partners": partners}
    except Exception:
        logger.exception("Partner administration list failed")
        raise HTTPException(status_code=500, detail="Не удалось загрузить партнёров")


@app.patch("/admin/partners/{partner_id}/status")
def admin_update_partner_status(
    partner_id: str,
    payload: PartnerStatusUpdateRequest,
    owner: dict = Depends(get_owner_user)
):
    try:
        partner_uuid = UUID(partner_id)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="Некорректный ID партнёра")

    new_status = (payload.status or "").strip().lower()
    allowed_statuses = {"active", "paused", "blocked", "rejected"}
    if new_status not in allowed_statuses:
        raise HTTPException(status_code=400, detail="Недопустимый статус партнёра")
    admin_note = (payload.admin_note or "").strip() or None
    if admin_note and len(admin_note) > 2000:
        raise HTTPException(status_code=400, detail="Комментарий слишком длинный")

    db = get_supabase()
    try:
        existing = (
            db.table("partner_profiles")
            .select("id, display_name, status, partner_type")
            .eq("id", str(partner_uuid))
            .limit(1)
            .execute()
        )
        if not existing.data:
            raise HTTPException(status_code=404, detail="Партнёр не найден")
        previous = existing.data[0]
        update_values = {
            "status": new_status,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        if new_status == "active" and previous.get("status") != "active":
            update_values["approved_at"] = datetime.now(timezone.utc).isoformat()
            update_values["approved_by"] = owner["id"]
        updated = (
            db.table("partner_profiles")
            .update(update_values)
            .eq("id", str(partner_uuid))
            .execute()
        )
        if not updated.data:
            raise HTTPException(status_code=500, detail="Не удалось обновить статус партнёра")
        try:
            db.table("admin_audit_logs").insert({
                "actor_telegram_id": owner["id"],
                "action": "partner_status_updated",
                "details": {
                    "partner_id": str(partner_uuid),
                    "display_name": previous.get("display_name"),
                    "previous_status": previous.get("status"),
                    "new_status": new_status,
                    "admin_note": admin_note
                }
            }).execute()
        except Exception:
            logger.exception("Partner status audit log write failed")
        return {"ok": True, "partner": updated.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner status update failed")
        raise HTTPException(status_code=500, detail="Не удалось изменить статус партнёра")


class PartnerMemberCreateRequest(BaseModel):
    telegram_user_id: str
    member_role: str = "editor"


class PartnerMemberUpdateRequest(BaseModel):
    member_role: str | None = None
    status: str | None = None


@app.post("/admin/partners/{partner_id}/members")
def admin_add_partner_member(
    partner_id: str,
    payload: PartnerMemberCreateRequest,
    owner: dict = Depends(get_owner_user)
):
    try:
        partner_uuid = str(UUID(partner_id))
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="Некорректный ID партнёра")

    telegram_user_id = (payload.telegram_user_id or "").strip()
    member_role = (payload.member_role or "").strip().lower()
    if not telegram_user_id.isdigit() or len(telegram_user_id) > 20:
        raise HTTPException(status_code=400, detail="Некорректный Telegram ID")
    if member_role not in {"manager", "editor", "analyst"}:
        raise HTTPException(status_code=400, detail="Недопустимая роль участника")

    db = get_supabase()
    try:
        partner = (
            db.table("partner_profiles")
            .select("id, display_name, status")
            .eq("id", partner_uuid)
            .limit(1)
            .execute()
        )
        if not partner.data:
            raise HTTPException(status_code=404, detail="Партнёр не найден")
        if partner.data[0].get("status") in {"blocked", "rejected"}:
            raise HTTPException(status_code=409, detail="Нельзя добавлять участников заблокированному или отклонённому партнёру")

        existing = (
            db.table("partner_members")
            .select("id, status")
            .eq("partner_id", partner_uuid)
            .eq("telegram_user_id", telegram_user_id)
            .limit(1)
            .execute()
        )
        if existing.data:
            raise HTTPException(status_code=409, detail="Этот пользователь уже добавлен в команду")

        created = db.table("partner_members").insert({
            "partner_id": partner_uuid,
            "telegram_user_id": telegram_user_id,
            "member_role": member_role,
            "status": "invited",
            "invited_by": owner["id"]
        }).execute()
        if not created.data:
            raise HTTPException(status_code=500, detail="Не удалось добавить участника")

        db.table("admin_audit_logs").insert({
            "actor_telegram_id": owner["id"],
            "action": "partner_member_invited",
            "target_telegram_id": telegram_user_id,
            "details": {
                "partner_id": partner_uuid,
                "member_role": member_role
            }
        }).execute()
        return {"ok": True, "member": created.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner member invitation failed")
        raise HTTPException(status_code=500, detail="Не удалось добавить участника")


@app.patch("/admin/partners/{partner_id}/members/{telegram_user_id}")
def admin_update_partner_member(
    partner_id: str,
    telegram_user_id: str,
    payload: PartnerMemberUpdateRequest,
    owner: dict = Depends(get_owner_user)
):
    try:
        partner_uuid = str(UUID(partner_id))
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="Некорректный ID партнёра")
    if not telegram_user_id.isdigit() or len(telegram_user_id) > 20:
        raise HTTPException(status_code=400, detail="Некорректный Telegram ID")

    updates = {}
    if payload.member_role is not None:
        role = payload.member_role.strip().lower()
        if role not in {"manager", "editor", "analyst"}:
            raise HTTPException(status_code=400, detail="Недопустимая роль участника")
        updates["member_role"] = role
    if payload.status is not None:
        status = payload.status.strip().lower()
        if status not in {"active", "invited", "disabled"}:
            raise HTTPException(status_code=400, detail="Недопустимый статус участника")
        updates["status"] = status
    if not updates:
        raise HTTPException(status_code=400, detail="Укажите новую роль или статус")

    db = get_supabase()
    try:
        existing = (
            db.table("partner_members")
            .select("id, member_role, status")
            .eq("partner_id", partner_uuid)
            .eq("telegram_user_id", telegram_user_id)
            .limit(1)
            .execute()
        )
        if not existing.data:
            raise HTTPException(status_code=404, detail="Участник не найден")
        if existing.data[0].get("member_role") == "owner":
            raise HTTPException(status_code=403, detail="Нельзя изменить роль или доступ владельца партнёра")
        updated = (
            db.table("partner_members")
            .update(updates)
            .eq("partner_id", partner_uuid)
            .eq("telegram_user_id", telegram_user_id)
            .execute()
        )
        if not updated.data:
            raise HTTPException(status_code=500, detail="Не удалось обновить участника")
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": owner["id"],
            "action": "partner_member_updated",
            "target_telegram_id": telegram_user_id,
            "details": {
                "partner_id": partner_uuid,
                "changes": updates,
                "previous_role": existing.data[0].get("member_role"),
                "previous_status": existing.data[0].get("status")
            }
        }).execute()
        return {"ok": True, "member": updated.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner member update failed")
        raise HTTPException(status_code=500, detail="Не удалось обновить участника")
# ADMINISTRATOR MANAGEMENT
# OWNER ONLY
class AdminCreateRequest(BaseModel):
    telegram_id: str
    display_name: str
@app.get("/admin/administrators")
def list_administrators(
    owner: dict = Depends(get_owner_user)
):
    db = get_supabase()
    try:
        result = (
            db.table("admin_users")
            .select(
                "id, telegram_id, display_name, role, created_at, created_by"
            )
            .eq("role", "admin")
            .order("created_at", desc=True)
            .execute()
        )
        return {
            "ok": True,
            "administrators": result.data or []
        }
    except Exception:
        logger.exception("Administrator list loading failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to load administrators"
        )
@app.post("/admin/administrators")
def create_administrator(
    request: AdminCreateRequest,
    owner: dict = Depends(get_owner_user)
):
    telegram_id = request.telegram_id.strip()
    display_name = request.display_name.strip()
    if not telegram_id.isdigit() or len(telegram_id) > 20:
        raise HTTPException(
            status_code=400,
            detail="Invalid Telegram ID"
        )
    if not display_name:
        raise HTTPException(
            status_code=400,
            detail="Administrator name is required"
        )
    if len(display_name) > 80:
        raise HTTPException(
            status_code=400,
            detail="Display name is too long"
        )
    if telegram_id == OWNER_TELEGRAM_ID:
        raise HTTPException(
            status_code=400,
            detail="Owner cannot be added as an administrator"
        )
    db = get_supabase()
    try:
        existing = (
            db.table("admin_users")
            .select("telegram_id")
            .eq("telegram_id", telegram_id)
            .limit(1)
            .execute()
        )
        if existing.data:
            raise HTTPException(
                status_code=409,
                detail="This administrator already exists"
            )
        db.table("admin_users").insert({
            "telegram_id": telegram_id,
            "display_name": display_name,
            "role": "admin",
            "created_by": owner["id"]
        }).execute()
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": owner["id"],
            "action": "admin_created",
            "target_telegram_id": telegram_id,
            "details": {
                "display_name": display_name
            }
        }).execute()
        return {
            "ok": True,
            "message": "Administrator added"
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Administrator creation failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to add administrator"
        )
@app.delete("/admin/administrators/{telegram_id}")
def delete_administrator(
    telegram_id: str,
    owner: dict = Depends(get_owner_user)
):
    if not telegram_id.isdigit():
        raise HTTPException(
            status_code=400,
            detail="Invalid Telegram ID"
        )
    if telegram_id == OWNER_TELEGRAM_ID:
        raise HTTPException(
            status_code=403,
            detail="Owner account cannot be removed"
        )
    db = get_supabase()
    try:
        existing = (
            db.table("admin_users")
            .select("telegram_id, display_name, role")
            .eq("telegram_id", telegram_id)
            .eq("role", "admin")
            .limit(1)
            .execute()
        )
        if not existing.data:
            raise HTTPException(
                status_code=404,
                detail="Administrator not found"
            )
        admin_record = existing.data[0]
        db.table("admin_users").delete().eq(
            "telegram_id", telegram_id
        ).eq(
            "role", "admin"
        ).execute()
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": owner["id"],
            "action": "admin_deleted",
            "target_telegram_id": telegram_id,
            "details": {
                "display_name": admin_record.get("display_name")
            }
        }).execute()
        return {
            "ok": True,
            "message": "Administrator access revoked"
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Administrator deletion failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to remove administrator"
        )
# ANNOUNCEMENTS
class AnnouncementCreateRequest(BaseModel):
    title: str
    message: str
    category: str = "news"
    status: str = "draft"
    starts_at: str | None = None
    ends_at: str | None = None

class AnnouncementUpdateRequest(BaseModel):
    title: str | None = None
    message: str | None = None
    category: str | None = None
    status: str | None = None
    starts_at: str | None = None
    ends_at: str | None = None

def validate_announcement_values(values: dict):
    if "title" in values:
        title = values["title"]
        if not isinstance(title, str) or not title.strip() or len(title.strip()) > 160:
            raise HTTPException(status_code=400, detail="Заголовок должен содержать от 1 до 160 символов")
        values["title"] = title.strip()
    if "message" in values:
        message = values["message"]
        if not isinstance(message, str) or not message.strip() or len(message.strip()) > 5000:
            raise HTTPException(status_code=400, detail="Текст должен содержать от 1 до 5000 символов")
        values["message"] = message.strip()
    if "category" in values and values["category"] not in ("news", "new_episodes", "maintenance"):
        raise HTTPException(status_code=400, detail="Некорректная категория объявления")
    if "status" in values and values["status"] not in ("draft", "published"):
        raise HTTPException(status_code=400, detail="Некорректный статус объявления")
    for field in ("starts_at", "ends_at"):
        value = values.get(field)
        if value:
            try:
                parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
                if parsed.tzinfo is None:
                    raise ValueError("Timezone is required")
            except (ValueError, TypeError):
                raise HTTPException(status_code=400, detail="Укажите корректные дату и время с часовым поясом")
    if values.get("starts_at") and values.get("ends_at"):
        start = datetime.fromisoformat(values["starts_at"].replace("Z", "+00:00"))
        end = datetime.fromisoformat(values["ends_at"].replace("Z", "+00:00"))
        if end <= start:
            raise HTTPException(status_code=400, detail="Окончание должно быть позже начала")
    return values

@app.get("/announcements")
def public_announcements():
    db = get_supabase()
    now = datetime.now(timezone.utc)
    try:
        result = (
            db.table("announcements")
            .select("id, title, message, category, starts_at, ends_at, published_at")
            .eq("status", "published")
            .order("published_at", desc=True)
            .limit(50)
            .execute()
        )
        visible = []
        for item in (result.data or []):
            start = datetime.fromisoformat(item["starts_at"].replace("Z", "+00:00")) if item.get("starts_at") else None
            end = datetime.fromisoformat(item["ends_at"].replace("Z", "+00:00")) if item.get("ends_at") else None
            if (start is None or now >= start) and (end is None or now < end):
                visible.append(item)
        return {"ok": True, "announcements": visible}
    except Exception:
        logger.exception("Public announcements loading failed")
        raise HTTPException(status_code=500, detail="Не удалось загрузить объявления")

@app.get("/admin/announcements")
def list_announcements(owner: dict = Depends(get_admin_user)):
    db = get_supabase()
    try:
        result = db.table("announcements").select("*").order("created_at", desc=True).limit(100).execute()
        return {"ok": True, "announcements": result.data or []}
    except Exception:
        logger.exception("Announcement list loading failed")
        raise HTTPException(status_code=500, detail="Не удалось загрузить объявления")

@app.post("/admin/announcements")
def create_announcement(request: AnnouncementCreateRequest, owner: dict = Depends(get_admin_user)):
    values = validate_announcement_values(request.dict(exclude_unset=True))
    if not values.get("title") or not values.get("message"):
        raise HTTPException(status_code=400, detail="Заполните заголовок и текст объявления")
    if values.get("status") == "published":
        values["published_at"] = datetime.now(timezone.utc).isoformat()
    values["created_by"] = owner["id"]
    db = get_supabase()
    try:
        result = db.table("announcements").insert(values).execute()
        if not result.data:
            raise HTTPException(status_code=500, detail="Объявление не создано")
        created = result.data[0]
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": owner["id"],
            "action": "announcement_created",
            "details": {"announcement_id": created["id"], "title": created["title"]}
        }).execute()
        return {"ok": True, "announcement": created}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Announcement creation failed")
        raise HTTPException(status_code=500, detail="Не удалось создать объявление")

@app.put("/admin/announcements/{announcement_id}")
def update_announcement(announcement_id: int, request: AnnouncementUpdateRequest, owner: dict = Depends(get_admin_user)):
    values = validate_announcement_values(request.dict(exclude_unset=True))
    if not values:
        raise HTTPException(status_code=400, detail="Нет изменений")
    db = get_supabase()
    try:
        existing = db.table("announcements").select("id, status, published_at").eq("id", announcement_id).limit(1).execute()
        if not existing.data:
            raise HTTPException(status_code=404, detail="Объявление не найдено")
        if values.get("status") == "published" and existing.data[0].get("status") != "published":
            values["published_at"] = datetime.now(timezone.utc).isoformat()
        if values.get("status") == "draft":
            values["published_at"] = None
        result = db.table("announcements").update(values).eq("id", announcement_id).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Объявление не найдено")
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": owner["id"],
            "action": "announcement_updated",
            "details": {"announcement_id": announcement_id, "fields": list(values.keys())}
        }).execute()
        return {"ok": True, "announcement": result.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Announcement update failed")
        raise HTTPException(status_code=500, detail="Не удалось обновить объявление")

@app.delete("/admin/announcements/{announcement_id}")
def delete_announcement(announcement_id: int, owner: dict = Depends(get_admin_user)):
    db = get_supabase()
    try:
        existing = db.table("announcements").select("id, title").eq("id", announcement_id).limit(1).execute()
        if not existing.data:
            raise HTTPException(status_code=404, detail="Объявление не найдено")
        db.table("announcements").delete().eq("id", announcement_id).execute()
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": owner["id"],
            "action": "announcement_deleted",
            "details": {"announcement_id": announcement_id, "title": existing.data[0].get("title")}
        }).execute()
        return {"ok": True, "message": "Объявление удалено"}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Announcement deletion failed")
        raise HTTPException(status_code=500, detail="Не удалось удалить объявление")

# SERIES MANAGEMENT
# ADMINS: READ, CREATE, UPDATE
# OWNER: READ, CREATE, UPDATE, DELETE
class SeriesCreateRequest(BaseModel):
    title: str
    description: str = ""
    poster_url: str = ""
    video_url: str = ""
    episodes_count: int = 1
    language: str = "Drama"
    genre: str = "Drama"
    audio_language: str = "Russian"
    subtitle_language: str = "English"
    release_year: int | None = None
    rating: float | None = None
    status: str = "published"
    country: str = ""
    age_rating: str = ""
    is_premium: bool = False
class SeriesUpdateRequest(BaseModel):
    title: str | None = None
    description: str | None = None
    poster_url: str | None = None
    video_url: str | None = None
    episodes_count: int | None = None
    language: str | None = None
    genre: str | None = None
    audio_language: str | None = None
    subtitle_language: str | None = None
    release_year: int | None = None
    rating: float | None = None
    status: str | None = None
    country: str | None = None
    age_rating: str | None = None
    is_premium: bool | None = None
def validate_series_values(values: dict):
    if "title" in values:
        title = values["title"]
        if not isinstance(title, str) or not title.strip():
            raise HTTPException(
                status_code=400,
                detail="Series title is required"
            )
        if len(title.strip()) > 200:
            raise HTTPException(
                status_code=400,
                detail="Series title is too long"
            )
        values["title"] = title.strip()
    if "episodes_count" in values:
        count = values["episodes_count"]
        if count is not None and not 1 <= count <= 10000:
            raise HTTPException(
                status_code=400,
                detail="Invalid episode count"
            )
    if "release_year" in values:
        year = values["release_year"]
        if year is not None and not 1888 <= year <= 2200:
            raise HTTPException(
                status_code=400,
                detail="Invalid release year"
            )
    if "rating" in values:
        rating = values["rating"]
        if rating is not None and not 0 <= rating <= 10:
            raise HTTPException(
                status_code=400,
                detail="Rating must be between 0 and 10"
            )
    for field in (
        "description",
        "poster_url",
        "video_url",
        "language",
        "genre",
        "audio_language",
        "subtitle_language",
        "status",
        "country",
        "age_rating"
    ):
        value = values.get(field)
        if isinstance(value, str):
            values[field] = value.strip()
    return values
# PARTNER FINANCIAL WORKFLOW
class PartnerPayoutRequest(BaseModel):
    amount: float
    currency: str = "USD"
    payout_method: str
    payout_details: dict


class PartnerPayoutReviewRequest(BaseModel):
    status: str
    admin_note: str | None = None
    external_reference: str | None = None


class PartnerRevenueRuleRequest(BaseModel):
    advertising_share_percent: float | None = None
    premium_share_percent: float | None = None


class PlatformRevenueRuleRequest(BaseModel):
    premium_share_percent: float


@app.get("/admin/platform-revenue-rules")
def admin_get_platform_revenue_rules(owner: dict = Depends(get_owner_user)):
    db = get_supabase()
    try:
        result = (
            db.table("partner_revenue_rules")
            .select("*")
            .eq("scope", "platform")
            .order("effective_from", desc=True)
            .execute()
        )
        rules = [
            row for row in (result.data or [])
            if row.get("partner_id") is None and row.get("is_active")
        ]
        return {"ok": True, "rules": rules}
    except Exception:
        logger.exception("Platform revenue rules loading failed")
        raise HTTPException(status_code=500, detail="Unable to load platform revenue rules")


@app.put("/admin/platform-revenue-rules")
def admin_update_platform_revenue_rules(
    payload: PlatformRevenueRuleRequest,
    owner: dict = Depends(get_owner_user)
):
    share = float(payload.premium_share_percent)
    if not 0 <= share <= 100:
        raise HTTPException(status_code=422, detail="Premium partner share must be between 0 and 100")
    db = get_supabase()
    now = datetime.now(timezone.utc).isoformat()
    try:
        active = (
            db.table("partner_revenue_rules")
            .select("id")
            .eq("scope", "platform")
            .eq("revenue_type", "premium")
            .eq("is_active", True)
            .execute()
        )
        active_ids = [
            row["id"] for row in (active.data or [])
            if row.get("id") is not None
        ]
        if active_ids:
            db.table("partner_revenue_rules").update({
                "is_active": False,
                "effective_to": now
            }).in_("id", active_ids).execute()

        inserted = db.table("partner_revenue_rules").insert({
            "revenue_type": "premium",
            "scope": "platform",
            "partner_id": None,
            "share_percent": share,
            "effective_from": now,
            "is_active": True,
            "created_by": owner["id"]
        }).execute()
        if not inserted.data:
            raise HTTPException(status_code=500, detail="Platform Premium share was not saved")
        partner_audit(db, owner["id"], "platform_premium_share_updated", {
            "premium_partner_share_percent": share,
            "platform_share_percent": 100 - share
        })
        return {
            "ok": True,
            "rule": inserted.data[0],
            "platform_share_percent": 100 - share,
            "partner_share_percent": share
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Platform revenue rules update failed")
        raise HTTPException(status_code=500, detail="Unable to update platform revenue rules")




def get_partner_financial_summary(db: Client, partner_id: str):
    earnings = []
    offset = 0
    page_size = 500
    while True:
        page = (
            db.table("partner_earnings")
            .select("id, revenue_type, gross_amount, platform_fee, partner_amount, currency, status, period_start, period_end, created_at")
            .eq("partner_id", partner_id)
            .order("created_at", desc=True)
            .range(offset, offset + page_size - 1)
            .execute()
        )
        rows = page.data or []
        earnings.extend(rows)
        if len(rows) < page_size:
            break
        offset += page_size
    payouts = []
    offset = 0
    while True:
        page = (
            db.table("partner_payouts")
            .select("id, amount, currency, status, payout_method, requested_at, reviewed_at, paid_at, external_reference, admin_note")
            .eq("partner_id", partner_id)
            .order("requested_at", desc=True)
            .range(offset, offset + page_size - 1)
            .execute()
        )
        rows = page.data or []
        payouts.extend(rows)
        if len(rows) < page_size:
            break
        offset += page_size
    currencies = {str(row.get("currency") or "USD").upper() for row in earnings}
    currencies.update(str(row.get("currency") or "USD").upper() for row in payouts)
    if not currencies:
        currencies = {"USD"}
    balances = {}
    for currency in currencies:
        payable = sum(
            float(row.get("partner_amount") or 0)
            for row in earnings
            if str(row.get("currency") or "USD").upper() == currency
            and row.get("status") in ("approved", "payable")
        )
        reserved = sum(
            float(row.get("amount") or 0)
            for row in payouts
            if str(row.get("currency") or "USD").upper() == currency
            and row.get("status") in ("requested", "under_review", "approved", "processing")
        )
        paid = sum(
            float(row.get("amount") or 0)
            for row in payouts
            if str(row.get("currency") or "USD").upper() == currency
            and row.get("status") == "paid"
        )
        balances[currency] = {
            "payable_earnings": round(payable, 2),
            "reserved_for_payout": round(reserved, 2),
            "paid_out": round(paid, 2),
            "available": round(max(0.0, payable - reserved - paid), 2)
        }
    return {"balances": balances, "earnings": earnings, "payouts": payouts}


@app.get("/partner/finance")
def get_partner_finance(
    partner_id: UUID,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    try:
        get_active_partner_context(db, partner_id, str(user["id"]))
        summary = get_partner_financial_summary(db, str(partner_id))
        return {"ok": True, "partner_id": str(partner_id), **summary}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner finance loading failed")
        raise HTTPException(status_code=500, detail="Unable to load partner finance")


@app.post("/partner/payouts")
def request_partner_payout(
    partner_id: UUID,
    payload: PartnerPayoutRequest,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    telegram_user_id = str(user["id"])
    try:
        role = get_active_partner_context(db, partner_id, telegram_user_id)
        if role not in {"owner", "manager"}:
            raise HTTPException(
                status_code=403,
                detail="Only partner owners and managers can request payouts"
            )
        currency = (payload.currency or "USD").strip().upper()
        method = (payload.payout_method or "").strip().lower()
        if currency != "USD":
            raise HTTPException(status_code=400, detail="Only USD payouts are currently supported")
        if method not in {"bank_transfer", "paypal", "wise", "other"}:
            raise HTTPException(status_code=400, detail="Unsupported payout method")
        if not isinstance(payload.payout_details, dict) or not payload.payout_details:
            raise HTTPException(status_code=400, detail="Payout details are required")
        details_text = json.dumps(payload.payout_details, ensure_ascii=False)
        if len(details_text) > 4000:
            raise HTTPException(status_code=400, detail="Payout details are too long")
        amount = round(float(payload.amount), 2)
        if amount <= 0 or amount > 1000000:
            raise HTTPException(status_code=400, detail="Invalid payout amount")
        summary = get_partner_financial_summary(db, str(partner_id))
        available = float(summary["balances"].get(currency, {}).get("available", 0))
        if amount > available:
            raise HTTPException(status_code=409, detail="Payout amount exceeds the available balance")
        created = db.table("partner_payouts").insert({
            "partner_id": str(partner_id),
            "amount": amount,
            "currency": currency,
            "status": "requested",
            "payout_method": method,
            "payout_details": payload.payout_details
        }).execute()
        if not created.data:
            raise HTTPException(status_code=500, detail="Payout request was not created")
        partner_audit(db, telegram_user_id, "partner_payout_requested", {
            "partner_id": str(partner_id),
            "payout_id": created.data[0].get("id"),
            "amount": amount,
            "currency": currency
        })
        return {"ok": True, "payout": created.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner payout request failed")
        raise HTTPException(status_code=500, detail="Unable to request partner payout")


@app.get("/admin/partner-payouts")
def admin_list_partner_payouts(
    status: str | None = None,
    owner: dict = Depends(get_owner_user)
):
    db = get_supabase()
    try:
        query = db.table("partner_payouts").select("*, partner_profiles(display_name, partner_type)").order("requested_at", desc=True).limit(300)
        if status:
            allowed = {"requested", "under_review", "approved", "rejected", "processing", "paid", "cancelled"}
            if status not in allowed:
                raise HTTPException(status_code=400, detail="Invalid payout status filter")
            query = query.eq("status", status)
        result = query.execute()
        return {"ok": True, "payouts": result.data or []}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Admin partner payout list failed")
        raise HTTPException(status_code=500, detail="Unable to load partner payouts")


@app.patch("/admin/partner-payouts/{payout_id}")
def admin_review_partner_payout(
    payout_id: int,
    payload: PartnerPayoutReviewRequest,
    owner: dict = Depends(get_owner_user)
):
    allowed = {"under_review", "approved", "rejected", "processing", "paid", "cancelled"}
    new_status = (payload.status or "").strip().lower()
    if new_status not in allowed:
        raise HTTPException(status_code=400, detail="Invalid payout status")
    note = (payload.admin_note or "").strip() or None
    reference = (payload.external_reference or "").strip() or None
    if note and len(note) > 2000:
        raise HTTPException(status_code=400, detail="Admin note is too long")
    if reference and len(reference) > 255:
        raise HTTPException(status_code=400, detail="External reference is too long")
    db = get_supabase()
    try:
        existing = db.table("partner_payouts").select("*").eq("id", payout_id).limit(1).execute()
        if not existing.data:
            raise HTTPException(status_code=404, detail="Payout request not found")
        payout = existing.data[0]
        current = payout.get("status")
        transitions = {
            "requested": {"under_review", "approved", "rejected", "cancelled"},
            "under_review": {"approved", "rejected", "cancelled"},
            "approved": {"processing", "rejected", "cancelled"},
            "processing": {"paid", "rejected"},
            "rejected": set(), "paid": set(), "cancelled": set()
        }
        if new_status != current and new_status not in transitions.get(current, set()):
            raise HTTPException(status_code=409, detail="Invalid payout status transition")
        updates = {
            "status": new_status,
            "reviewed_at": datetime.now(timezone.utc).isoformat(),
            "reviewed_by": owner["id"]
        }
        if note is not None:
            updates["admin_note"] = note
        if reference is not None:
            updates["external_reference"] = reference
        if new_status == "paid":
            updates["paid_at"] = datetime.now(timezone.utc).isoformat()
        updated = db.table("partner_payouts").update(updates).eq("id", payout_id).eq("status", current).execute()
        if not updated.data:
            raise HTTPException(status_code=409, detail="Payout was changed by another administrator; refresh and retry")
        partner_audit(db, owner["id"], "partner_payout_status_updated", {
            "partner_id": payout.get("partner_id"),
            "payout_id": payout_id,
            "previous_status": current,
            "new_status": new_status
        })
        return {"ok": True, "payout": updated.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Admin partner payout review failed")
        raise HTTPException(status_code=500, detail="Unable to update payout request")


@app.get("/admin/partners/{partner_id}/revenue-rules")
def admin_get_partner_revenue_rules(
    partner_id: UUID,
    owner: dict = Depends(get_owner_user)
):
    db = get_supabase()
    try:
        result = db.table("partner_revenue_rules").select("*").eq("partner_id", str(partner_id)).order("effective_from", desc=True).execute()
        return {"ok": True, "rules": result.data or []}
    except Exception:
        logger.exception("Partner revenue rules loading failed")
        raise HTTPException(status_code=500, detail="Unable to load partner revenue rules")


@app.put("/admin/partners/{partner_id}/revenue-rules")
def admin_set_partner_revenue_rules(
    partner_id: UUID,
    payload: PartnerRevenueRuleRequest,
    owner: dict = Depends(get_owner_user)
):
    provided = {
        "advertising": payload.advertising_share_percent,
        "premium": payload.premium_share_percent
    }
    if all(value is None for value in provided.values()):
        raise HTTPException(status_code=400, detail="Provide at least one revenue share percentage")
    for value in provided.values():
        if value is not None and (not 0 <= float(value) <= 100):
            raise HTTPException(status_code=400, detail="Revenue share must be between 0 and 100")
    db = get_supabase()
    now = datetime.now(timezone.utc).isoformat()
    try:
        partner = db.table("partner_profiles").select("id, status").eq("id", str(partner_id)).limit(1).execute()
        if not partner.data:
            raise HTTPException(status_code=404, detail="Partner not found")
        saved_rules = []
        for revenue_type, share in provided.items():
            if share is None:
                continue
            active = db.table("partner_revenue_rules").select("id").eq("scope", "partner").eq("partner_id", str(partner_id)).eq("revenue_type", revenue_type).eq("is_active", True).execute()
            active_ids = [row["id"] for row in (active.data or [])]
            if active_ids:
                db.table("partner_revenue_rules").update({"is_active": False, "effective_to": now}).in_("id", active_ids).execute()
            inserted = db.table("partner_revenue_rules").insert({
                "revenue_type": revenue_type,
                "scope": "partner",
                "partner_id": str(partner_id),
                "share_percent": float(share),
                "effective_from": now,
                "is_active": True,
                "created_by": owner["id"]
            }).execute()
            if not inserted.data:
                raise HTTPException(status_code=500, detail="Revenue rule was not saved")
            saved_rules.append(inserted.data[0])
        partner_audit(db, owner, "partner_revenue_rules_updated", {
            "partner_id": str(partner_id),
            "rules": [{"revenue_type": row["revenue_type"], "share_percent": row["share_percent"]} for row in saved_rules]
        })
        return {"ok": True, "rules": saved_rules}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner revenue rules update failed")
        raise HTTPException(status_code=500, detail="Unable to update partner revenue rules")


# PARTNER ANALYTICS AND EARNINGS READ API
@app.get("/partner/analytics")
def get_partner_analytics(
    partner_id: UUID,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    try:
        get_active_partner_context(db, partner_id, str(user["id"]))
        series_result = (
            db.table("series")
            .select("id, title, status")
            .eq("partner_id", str(partner_id))
            .execute()
        )
        partner_series = series_result.data or []
        analytics = []
        total_views = 0
        total_ad_impressions = 0
        total_premium_qualified_views = 0
        total_premium_watch_seconds = 0
        unique_viewers = set()
        month_start = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        if month_start.month == 12:
            next_month_start = month_start.replace(year=month_start.year + 1, month=1)
        else:
            next_month_start = month_start.replace(month=month_start.month + 1)
        for series_item in partner_series:
            series_id = str(series_item["id"])
            views_result = (
                db.table("video_play_events")
                .select("id", count="exact")
                .eq("series_id", series_id)
                .limit(1)
                .execute()
            )
            views_count = views_result.count if views_result.count is not None else len(views_result.data or [])
            viewers = set()
            offset = 0
            page_size = 1000
            while True:
                viewer_page = (
                    db.table("video_play_events")
                    .select("user_id")
                    .eq("series_id", series_id)
                    .range(offset, offset + page_size - 1)
                    .execute()
                )
                rows = viewer_page.data or []
                viewers.update(str(row["user_id"]) for row in rows if row.get("user_id"))
                if len(rows) < page_size:
                    break
                offset += page_size
            unique_viewers.update(viewers)
            ad_result = (
                db.table("ad_impressions")
                .select("id", count="exact")
                .eq("series_id", series_id)
                .execute()
            )
            ad_count = ad_result.count if ad_result.count is not None else len(ad_result.data or [])
            premium_watch_result = (
                db.table("partner_watch_sessions")
                .select("episode_id, telegram_user_id, qualified_seconds, watched_seconds")
                .eq("partner_id", str(partner_id))
                .eq("series_id", series_id)
                .eq("is_premium_viewer", True)
                .gte("started_at", month_start.isoformat())
                .lt("started_at", next_month_start.isoformat())
                .execute()
            )
            premium_by_user_episode = {}
            premium_watch_seconds = 0
            for watch_row in (premium_watch_result.data or []):
                key = (str(watch_row.get("telegram_user_id")), str(watch_row.get("episode_id")))
                bucket = premium_by_user_episode.setdefault(key, {"qualified": 0, "watched": 0})
                bucket["qualified"] += int(watch_row.get("qualified_seconds") or 0)
                bucket["watched"] += int(watch_row.get("watched_seconds") or 0)
                premium_watch_seconds += int(watch_row.get("watched_seconds") or 0)
            premium_qualified_views = sum(
                1 for bucket in premium_by_user_episode.values()
                if bucket["qualified"] >= 60
            )
            total_views += views_count
            total_ad_impressions += ad_count
            total_premium_qualified_views += premium_qualified_views
            total_premium_watch_seconds += premium_watch_seconds
            analytics.append({
                "series_id": series_id,
                "title": series_item.get("title") or "Untitled",
                "status": series_item.get("status"),
                "views": views_count,
                "unique_viewers": len(viewers),
                "ad_impressions": ad_count,
                "premium_qualified_views_this_month": premium_qualified_views,
                "premium_watch_seconds_this_month": premium_watch_seconds
            })
        earnings_result = (
            db.table("partner_earnings")
            .select("id, revenue_type, period_start, period_end, gross_amount, platform_fee, partner_amount, currency, status, created_at")
            .eq("partner_id", str(partner_id))
            .order("created_at", desc=True)
            .limit(100)
            .execute()
        )
        earnings = earnings_result.data or []
        totals_by_type = {}
        for item in earnings:
            revenue_type = item.get("revenue_type") or "other"
            bucket = totals_by_type.setdefault(revenue_type, {
                "gross_amount": 0.0, "platform_fee": 0.0,
                "partner_amount": 0.0, "currency": item.get("currency") or "USD"
            })
            bucket["gross_amount"] += float(item.get("gross_amount") or 0)
            bucket["platform_fee"] += float(item.get("platform_fee") or 0)
            bucket["partner_amount"] += float(item.get("partner_amount") or 0)
        return {
            "ok": True,
            "partner_id": str(partner_id),
            "totals": {
                "views": total_views,
                "unique_viewers": len(unique_viewers),
                "ad_impressions": total_ad_impressions,
                "premium_qualified_views_this_month": total_premium_qualified_views,
                "premium_watch_seconds_this_month": total_premium_watch_seconds
            },
            "series": analytics,
            "earnings": earnings,
            "earnings_by_type": totals_by_type,
            "revenue_configured": bool(totals_by_type)
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner analytics loading failed")
        raise HTTPException(status_code=500, detail="Unable to load partner analytics")


# PARTNER SERIES MANAGEMENT
def require_partner_membership(db: Client, partner_id: str, user: dict, allowed_roles=None):
    membership = (
        db.table("partner_members")
        .select("member_role, status")
        .eq("partner_id", partner_id)
        .eq("telegram_user_id", str(user["id"]))
        .eq("status", "active")
        .limit(1)
        .execute()
    )
    if not membership.data:
        raise HTTPException(status_code=403, detail="Active partner membership required")
    role = membership.data[0].get("member_role")
    if allowed_roles is not None and role not in allowed_roles:
        raise HTTPException(status_code=403, detail="Insufficient partner permissions")
    profile = (
        db.table("partner_profiles")
        .select("id, status")
        .eq("id", partner_id)
        .limit(1)
        .execute()
    )
    if not profile.data or profile.data[0].get("status") != "active":
        raise HTTPException(status_code=403, detail="Partner account is not active")
    return role


def write_partner_audit(db: Client, user: dict, action: str, details: dict):
    try:
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": str(user["id"]),
            "action": action,
            "details": details
        }).execute()
    except Exception:
        logger.exception("Partner content audit log write failed")


@app.post("/partner/series")
def create_partner_series(
    partner_id: UUID,
    request: SeriesCreateRequest,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    partner_uuid = str(partner_id)
    try:
        require_partner_membership(
            db, partner_uuid, user,
            allowed_roles={"owner", "manager", "editor"}
        )
        values = validate_series_values(request.dict(exclude_unset=True))
        if not values.get("title"):
            raise HTTPException(status_code=400, detail="Series title is required")
        values.pop("status", None)
        values["status"] = "draft"
        values["is_premium"] = False
        values["partner_id"] = partner_uuid
        created = db.table("series").insert(values).execute()
        if not created.data:
            raise HTTPException(status_code=500, detail="Series was not created")
        record = created.data[0]
        write_partner_audit(db, user, "partner_series_created", {
            "partner_id": partner_uuid,
            "series_id": record.get("id"),
            "title": record.get("title")
        })
        return {"ok": True, "series": record}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner series creation failed")
        raise HTTPException(status_code=500, detail="Unable to create partner series")


@app.put("/partner/series/{series_id}")
def update_partner_series(
    series_id: UUID,
    partner_id: UUID,
    request: SeriesUpdateRequest,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    partner_uuid = str(partner_id)
    try:
        require_partner_membership(
            db, partner_uuid, user,
            allowed_roles={"owner", "manager", "editor"}
        )
        existing = (
            db.table("series")
            .select("id, title, partner_id")
            .eq("id", str(series_id))
            .eq("partner_id", partner_uuid)
            .limit(1)
            .execute()
        )
        if not existing.data:
            raise HTTPException(status_code=404, detail="Partner series not found")
        values = validate_series_values(request.dict(exclude_unset=True))
        values.pop("status", None)
        values.pop("is_premium", None)
        values.pop("partner_id", None)
        if not values:
            raise HTTPException(status_code=400, detail="No editable changes provided")
        updated = (
            db.table("series")
            .update(values)
            .eq("id", str(series_id))
            .eq("partner_id", partner_uuid)
            .execute()
        )
        if not updated.data:
            raise HTTPException(status_code=404, detail="Partner series not found")
        write_partner_audit(db, user, "partner_series_updated", {
            "partner_id": partner_uuid,
            "series_id": str(series_id),
            "fields": list(values.keys())
        })
        return {"ok": True, "series": updated.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner series update failed")
        raise HTTPException(status_code=500, detail="Unable to update partner series")


@app.delete("/partner/series/{series_id}")
def delete_partner_series(
    series_id: UUID,
    partner_id: UUID,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    partner_uuid = str(partner_id)
    try:
        require_partner_membership(
            db, partner_uuid, user,
            allowed_roles={"owner", "manager"}
        )
        existing = (
            db.table("series")
            .select("id, title")
            .eq("id", str(series_id))
            .eq("partner_id", partner_uuid)
            .limit(1)
            .execute()
        )
        if not existing.data:
            raise HTTPException(status_code=404, detail="Partner series not found")
        linked_episodes = (
            db.table("episodes")
            .select("id")
            .eq("series_id", str(series_id))
            .limit(1)
            .execute()
        )
        if linked_episodes.data:
            raise HTTPException(
                status_code=409,
                detail="Сначала удалите эпизоды этого сериала"
            )
        db.table("series").delete().eq(
            "id", str(series_id)
        ).eq("partner_id", partner_uuid).execute()
        write_partner_audit(db, user, "partner_series_deleted", {
            "partner_id": partner_uuid,
            "series_id": str(series_id),
            "title": existing.data[0].get("title")
        })
        return {"ok": True, "message": "Series deleted"}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner series deletion failed")
        raise HTTPException(status_code=500, detail="Unable to delete partner series")


@app.get("/admin/series")
def list_series(
    admin: dict = Depends(get_admin_user)
):
    db = get_supabase()
    try:
        result = (
            db.table("series")
            .select("*")
            .order("created_at", desc=True)
            .execute()
        )
        return {
            "ok": True,
            "series": result.data or []
        }
    except Exception:
        logger.exception("Series list loading failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to load series"
        )
@app.post("/admin/series")
def create_series(
    request: SeriesCreateRequest,
    admin: dict = Depends(get_admin_user)
):
    values = validate_series_values(
        request.dict(exclude_unset=True)
    )
    if not values.get("title"):
        raise HTTPException(
            status_code=400,
            detail="Series title is required"
        )
    db = get_supabase()
    try:
        result = (
            db.table("series")
            .insert(values)
            .execute()
        )
        if not result.data:
            raise HTTPException(
                status_code=500,
                detail="Series was not created"
            )
        created = result.data[0]
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": admin["id"],
            "action": "series_created",
            "details": {
                "series_id": created.get("id"),
                "title": created.get("title")
            }
        }).execute()
        return {
            "ok": True,
            "series": created
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Series creation failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to create series"
        )
@app.put("/admin/series/{series_id}")
def update_series(
    series_id: UUID,
    request: SeriesUpdateRequest,
    admin: dict = Depends(get_admin_user)
):
    values = validate_series_values(
        request.dict(exclude_unset=True)
    )
    if not values:
        raise HTTPException(
            status_code=400,
            detail="No changes provided"
        )
    db = get_supabase()
    try:
        existing = db.table("series").select("id, is_premium").eq("id", str(series_id)).limit(1).execute()
        if not existing.data:
            raise HTTPException(status_code=404, detail="Series not found")
        was_premium = bool(existing.data[0].get("is_premium"))
        will_be_premium = bool(values.get("is_premium", was_premium))
        if will_be_premium and not was_premium:
            episode_rows = db.table("episodes").select("id, video_url, subtitle_url").eq("series_id", str(series_id)).execute()
            for episode_row in episode_rows.data or []:
                private_values = {
                    "video_url": copy_public_media_to_private(db, episode_row.get("video_url"), "video_url"),
                    "subtitle_url": copy_public_media_to_private(db, episode_row.get("subtitle_url"), "subtitle_url") if episode_row.get("subtitle_url") else None,
                }
                db.table("episodes").update(private_values).eq("id", episode_row["id"]).execute()
                track_rows = db.table("episode_audio_tracks").select("id, video_url, subtitle_url").eq("episode_id", episode_row["id"]).execute()
                for track_row in track_rows.data or []:
                    track_values = {
                        "video_url": copy_public_media_to_private(db, track_row.get("video_url"), "audio track video"),
                        "subtitle_url": copy_public_media_to_private(db, track_row.get("subtitle_url"), "audio track subtitle") if track_row.get("subtitle_url") else None,
                    }
                    db.table("episode_audio_tracks").update(track_values).eq("id", track_row["id"]).execute()
        result = (
            db.table("series")
            .update(values)
            .eq("id", str(series_id))
            .execute()
        )
        if not result.data:
            raise HTTPException(status_code=404, detail="Series not found")
        updated = result.data[0]
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": admin["id"],
            "action": "series_updated",
            "details": {
                "series_id": str(series_id),
                "fields": list(values.keys())
            }
        }).execute()
        return {
            "ok": True,
            "series": updated
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Series update failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to update series"
        )
@app.delete("/admin/series/{series_id}")
def delete_series(
    series_id: UUID,
    owner: dict = Depends(get_owner_user)
):
    db = get_supabase()
    try:
        existing = (
            db.table("series")
            .select("id, title")
            .eq("id", str(series_id))
            .limit(1)
            .execute()
        )
        if not existing.data:
            raise HTTPException(
                status_code=404,
                detail="Series not found"
            )
        series_record = existing.data[0]
        db.table("series").delete().eq(
            "id", str(series_id)
        ).execute()
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": owner["id"],
            "action": "series_deleted",
            "details": {
                "series_id": str(series_id),
                "title": series_record.get("title")
            }
        }).execute()
        return {
            "ok": True,
            "message": "Series deleted"
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Series deletion failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to delete series"
        )

# PARTNER SERIES MANAGEMENT
# OWNER / MANAGER / EDITOR: CREATE AND UPDATE
# OWNER / MANAGER: DELETE
def get_active_partner_context(db: Client, partner_id: UUID, telegram_user_id: str):
    partner_uuid = str(partner_id)
    membership = (
        db.table("partner_members")
        .select("member_role, status")
        .eq("partner_id", partner_uuid)
        .eq("telegram_user_id", telegram_user_id)
        .eq("status", "active")
        .limit(1)
        .execute()
    )
    if not membership.data:
        raise HTTPException(status_code=403, detail="Active partner membership required")
    profile = (
        db.table("partner_profiles")
        .select("id, status")
        .eq("id", partner_uuid)
        .limit(1)
        .execute()
    )
    if not profile.data or profile.data[0].get("status") != "active":
        raise HTTPException(status_code=403, detail="Partner account is not active")
    return membership.data[0]["member_role"]


def require_partner_content_role(role: str, allow_delete: bool = False):
    allowed = ("owner", "manager") if allow_delete else ("owner", "manager", "editor")
    if role not in allowed:
        raise HTTPException(status_code=403, detail="Your partner role cannot manage this content")


def partner_audit(db: Client, telegram_user_id: str, action: str, details: dict):
    try:
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": telegram_user_id,
            "action": action,
            "details": details
        }).execute()
    except Exception:
        logger.exception("Partner content audit logging failed")


# OWNER PLATFORM STATISTICS

@app.get("/admin/statistics")
def admin_statistics(
    owner: dict = Depends(get_owner_user)
):
    db = get_supabase()
    try:
        from datetime import datetime, timedelta, timezone

        now = datetime.now(timezone.utc)
        since_7d = (now - timedelta(days=7)).isoformat()
        since_30d = (now - timedelta(days=30)).isoformat()

        history_result = (
            db.table("watch_history")
            .select("user_id, series_id, episode_number, created_at")
            .execute()
        )
        favorites_result = (
            db.table("favorites")
            .select("user_id, series_id")
            .execute()
        )
        series_result = (
            db.table("series")
            .select("id, title")
            .execute()
        )
        plays_result = (
            db.table("video_play_events")
            .select("user_id, series_id, episode_number, started_at")
            .execute()
        )

        history = history_result.data or []
        favorites = favorites_result.data or []
        series_rows = series_result.data or []
        plays = plays_result.data or []

        known_viewers = {
            str(row["user_id"])
            for row in history + favorites
            if row.get("user_id") is not None
        }
        active_7d = set()
        active_30d = set()
        for row in history:
            user_id = str(row.get("user_id") or "")
            created_at = row.get("created_at")
            if not user_id or not created_at:
                continue
            if created_at >= since_30d:
                active_30d.add(user_id)
            if created_at >= since_7d:
                active_7d.add(user_id)

        series_by_id = {
            str(row["id"]): row.get("title") or "Untitled"
            for row in series_rows
        }
        series_viewers = {}
        series_positions = {}
        series_play_counts = {}
        episode_play_counts = {}
        unique_play_viewers = set()

        for row in history:
            series_id = str(row.get("series_id") or "")
            user_id = str(row.get("user_id") or "")
            if not series_id:
                continue
            series_viewers.setdefault(series_id, set())
            if user_id:
                series_viewers[series_id].add(user_id)
            series_positions[series_id] = series_positions.get(series_id, 0) + 1

        for row in plays:
            series_id = str(row.get("series_id") or "")
            episode_number = row.get("episode_number")
            user_id = str(row.get("user_id") or "")
            if not series_id or episode_number is None:
                continue
            series_play_counts[series_id] = series_play_counts.get(series_id, 0) + 1
            key = (series_id, int(episode_number))
            episode_play_counts[key] = episode_play_counts.get(key, 0) + 1
            if user_id:
                unique_play_viewers.add(user_id)

        top_series = [
            {
                "series_id": series_id,
                "title": series_by_id.get(series_id, "Deleted series"),
                "viewer_count": len(viewers),
                "saved_positions": series_positions.get(series_id, 0),
                "play_count": series_play_counts.get(series_id, 0)
            }
            for series_id, viewers in series_viewers.items()
        ]
        for series_id, play_count in series_play_counts.items():
            if not any(item["series_id"] == series_id for item in top_series):
                top_series.append({
                    "series_id": series_id,
                    "title": series_by_id.get(series_id, "Deleted series"),
                    "viewer_count": 0,
                    "saved_positions": 0,
                    "play_count": play_count
                })
        top_series.sort(
            key=lambda item: (item["play_count"], item["viewer_count"]),
            reverse=True
        )

        top_episodes = [
            {
                "series_id": series_id,
                "title": series_by_id.get(series_id, "Deleted series"),
                "episode_number": episode_number,
                "play_count": play_count
            }
            for (series_id, episode_number), play_count in episode_play_counts.items()
        ]
        top_episodes.sort(key=lambda item: item["play_count"], reverse=True)

        daily_play_counts = {}
        for row in plays:
            started_at = row.get("started_at")
            if not started_at:
                continue
            try:
                played_at = datetime.fromisoformat(
                    started_at.replace("Z", "+00:00")
                )
                if played_at.tzinfo is None:
                    played_at = played_at.replace(tzinfo=timezone.utc)
                day_key = played_at.astimezone(timezone.utc).date().isoformat()
                daily_play_counts[day_key] = daily_play_counts.get(day_key, 0) + 1
            except (TypeError, ValueError):
                continue

        today = now.date()
        daily_plays_7d = [
            {
                "date": (today - timedelta(days=offset)).isoformat(),
                "count": daily_play_counts.get(
                    (today - timedelta(days=offset)).isoformat(), 0
                )
            }
            for offset in range(6, -1, -1)
        ]
        daily_plays_30d = [
            {
                "date": (today - timedelta(days=offset)).isoformat(),
                "count": daily_play_counts.get(
                    (today - timedelta(days=offset)).isoformat(), 0
                )
            }
            for offset in range(29, -1, -1)
        ]

        return {
            "ok": True,
            "statistics": {
                "known_viewers": len(known_viewers),
                "active_viewers_7d": len(active_7d),
                "active_viewers_30d": len(active_30d),
                "saved_watch_positions": len(history),
                "favorites": len(favorites),
                "total_play_events": len(plays),
                "unique_play_viewers": len(unique_play_viewers),
                "top_series": top_series[:10],
                "top_episodes": top_episodes[:10],
                "daily_plays_7d": daily_plays_7d,
                "daily_plays_30d": daily_plays_30d
            }
        }
    except Exception:
        logger.exception("Platform statistics loading failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to load platform statistics"
        )

class MaintenanceSettingsRequest(BaseModel):
    enabled: bool
    message: str = "MiniDrama временно на техобслуживании."
    starts_at: str | None = None
    ends_at: str | None = None


def get_maintenance_settings(db):
    result = (
        db.table("platform_settings")
        .select("maintenance_enabled, maintenance_message, maintenance_start, maintenance_end, updated_at")
        .eq("id", 1)
        .limit(1)
        .execute()
    )
    row = result.data[0] if result.data else {}
    return {
        "enabled": bool(row.get("maintenance_enabled", False)),
        "message": row.get("maintenance_message") or "MiniDrama временно на техобслуживании.",
        "starts_at": row.get("maintenance_start"),
        "ends_at": row.get("maintenance_end"),
        "updated_at": row.get("updated_at")
    }


@app.get("/maintenance")
def public_maintenance_status():
    try:
        settings = get_maintenance_settings(get_supabase())
        now = datetime.now(timezone.utc)
        starts_at = settings.get("starts_at")
        ends_at = settings.get("ends_at")
        active = bool(settings.get("enabled"))
        if starts_at:
            start_time = datetime.fromisoformat(starts_at.replace("Z", "+00:00"))
            if start_time.tzinfo is None:
                start_time = start_time.replace(tzinfo=timezone.utc)
            active = active and now >= start_time
        if ends_at:
            end_time = datetime.fromisoformat(ends_at.replace("Z", "+00:00"))
            if end_time.tzinfo is None:
                end_time = end_time.replace(tzinfo=timezone.utc)
            active = active and now < end_time
        settings["enabled"] = active
        settings["scheduled"] = bool(starts_at or ends_at)
        return {"ok": True, "maintenance": settings}
    except Exception:
        logger.exception("Maintenance status loading failed")
        raise HTTPException(status_code=503, detail="Maintenance status unavailable")


@app.get("/admin/system/maintenance")
def admin_get_maintenance(owner: dict = Depends(get_owner_user)):
    try:
        return {"ok": True, "maintenance": get_maintenance_settings(get_supabase())}
    except Exception:
        logger.exception("Maintenance settings loading failed")
        raise HTTPException(status_code=500, detail="Unable to load maintenance settings")


@app.put("/admin/system/maintenance")
def admin_update_maintenance(
    payload: MaintenanceSettingsRequest,
    owner: dict = Depends(get_owner_user)
):
    db = get_supabase()
    try:
        db.table("platform_settings").upsert({
            "id": 1,
            "maintenance_enabled": payload.enabled,
            "maintenance_message": payload.message.strip() or "MiniDrama временно на техобслуживании.",
            "maintenance_start": payload.starts_at,
            "maintenance_end": payload.ends_at,
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "updated_by": str(owner.get("id", ""))
        }).execute()
        return {"ok": True, "maintenance": get_maintenance_settings(db)}
    except Exception:
        logger.exception("Maintenance settings update failed")
        raise HTTPException(status_code=500, detail="Unable to update maintenance settings")


# OWNER SYSTEM OVERVIEW

@app.get("/admin/system/overview")
def admin_system_overview(
    owner: dict = Depends(get_owner_user)
):
    db = get_supabase()
    try:
        series_result = (
            db.table("series")
            .select("id", count="exact")
            .execute()
        )
        episodes_result = (
            db.table("episodes")
            .select("id", count="exact")
            .execute()
        )
        admins_result = (
            db.table("admin_users")
            .select("id", count="exact")
            .eq("role", "admin")
            .execute()
        )
        activity_result = (
            db.table("admin_audit_logs")
            .select(
                "id, actor_telegram_id, action, target_telegram_id, details, created_at"
            )
            .order("created_at", desc=True)
            .limit(20)
            .execute()
        )
        storage_status = "connected"
        try:
            db.storage.from_(STORAGE_BUCKET).list(
                path="",
                options={"limit": 1}
            )
        except Exception:
            logger.exception("Video storage health check failed")
            storage_status = "error"

        return {
            "ok": True,
            "system_status": {
                "api": "online",
                "supabase": "connected",
                "storage": storage_status
            },
            "totals": {
                "series": series_result.count or 0,
                "episodes": episodes_result.count or 0,
                "administrators": admins_result.count or 0
            },
            "recent_activity": activity_result.data or []
        }
    except Exception:
        logger.exception("System overview loading failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to load system overview"
        )

# EPISODES MANAGEMENT
class EpisodeCreateRequest(BaseModel):
    series_id: UUID
    episode_number: int
    title: str
    video_url: str
    subtitle_url: str = ""
    duration_seconds: int | None = None
    is_premium: bool = False
class EpisodeUpdateRequest(BaseModel):
    episode_number: int | None = None
    title: str | None = None
    video_url: str | None = None
    subtitle_url: str | None = None
    duration_seconds: int | None = None
    is_premium: bool | None = None
def validate_episode_values(values: dict):
    if "episode_number" in values:
        number = values["episode_number"]
        if number is not None and not 1 <= number <= 10000:
            raise HTTPException(
                status_code=400,
                detail="Invalid episode number"
            )
    if "title" in values:
        title = values["title"]
        if not isinstance(title, str) or not title.strip():
            raise HTTPException(
                status_code=400,
                detail="Episode title is required"
            )
        if len(title.strip()) > 200:
            raise HTTPException(
                status_code=400,
                detail="Episode title is too long"
            )
        values["title"] = title.strip()
    for field in ("video_url", "subtitle_url"):
        if field in values:
            value = values[field]
            if value is not None:
                value = value.strip()
                if len(value) > 2048:
                    raise HTTPException(
                        status_code=400,
                        detail=f"{field} is too long"
                    )
                values[field] = value
    if "duration_seconds" in values:
        duration = values["duration_seconds"]
        if duration is not None and not 0 <= duration <= 86400:
            raise HTTPException(
                status_code=400,
                detail="Invalid episode duration"
            )
    return values
def check_episode_series(db, series_id: str):
    result = (
        db.table("series")
        .select("id, is_premium")
        .eq("id", series_id)
        .limit(1)
        .execute()
    )
    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Series not found"
        )
    return result.data[0]
def sync_series_episodes_count(db, series_id: str):
    result = (
        db.table("episodes")
        .select("id", count="exact")
        .eq("series_id", series_id)
        .execute()
    )
    episodes_count = result.count or 0
    db.table("series").update({
        "episodes_count": episodes_count
    }).eq("id", series_id).execute()
    return episodes_count
@app.get("/admin/series/{series_id}/episodes")
def list_episodes(
    series_id: UUID,
    admin: dict = Depends(get_admin_user)
):
    db = get_supabase()
    try:
        check_episode_series(db, str(series_id))
        result = (
            db.table("episodes")
            .select("*")
            .eq("series_id", str(series_id))
            .order("episode_number")
            .execute()
        )
        sync_series_episodes_count(db, str(series_id))
        return {
            "ok": True,
            "episodes": result.data or []
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Episode list loading failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to load episodes"
        )
@app.post("/admin/episodes")
def create_episode(
    request: EpisodeCreateRequest,
    admin: dict = Depends(get_admin_user)
):
    values = validate_episode_values(
        request.dict(exclude_unset=True)
    )
    if not values.get("title"):
        raise HTTPException(
            status_code=400,
            detail="Episode title is required"
        )
    if not values.get("video_url"):
        raise HTTPException(
            status_code=400,
            detail="Video URL is required"
        )
    db = get_supabase()
    try:
        series_id = str(values["series_id"])
        series_record = check_episode_series(db, series_id)
        episode_requires_premium = bool(values.get("is_premium")) or bool(series_record.get("is_premium"))
        if episode_requires_premium:
            ensure_premium_storage_bucket(db)
            validate_private_episode_media(values)
        existing = (
            db.table("episodes")
            .select("id")
            .eq("series_id", series_id)
            .eq("episode_number", values["episode_number"])
            .limit(1)
            .execute()
        )
        if existing.data:
            raise HTTPException(
                status_code=409,
                detail="This episode number already exists"
            )
        result = (
            db.table("episodes")
            .insert(values)
            .execute()
        )
        if not result.data:
            raise HTTPException(
                status_code=500,
                detail="Episode was not created"
            )
        created = result.data[0]
        sync_series_episodes_count(db, series_id)
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": admin["id"],
            "action": "episode_created",
            "details": {
                "episode_id": created.get("id"),
                "series_id": series_id,
                "episode_number": created.get("episode_number")
            }
        }).execute()
        return {
            "ok": True,
            "episode": created
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Episode creation failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to create episode"
        )
@app.put("/admin/episodes/{episode_id}")
def update_episode(
    episode_id: int,
    request: EpisodeUpdateRequest,
    admin: dict = Depends(get_admin_user)
):
    values = validate_episode_values(
        request.dict(exclude_unset=True)
    )
    if not values:
        raise HTTPException(
            status_code=400,
            detail="No changes provided"
        )
    db = get_supabase()
    try:
        existing = (
            db.table("episodes")
            .select("*")
            .eq("id", episode_id)
            .limit(1)
            .execute()
        )
        if not existing.data:
            raise HTTPException(
                status_code=404,
                detail="Episode not found"
            )
        current = existing.data[0]
        series_record = check_episode_series(db, str(current["series_id"]))
        target_is_premium = bool(values.get("is_premium", current.get("is_premium", False)))
        series_is_premium = bool(series_record.get("is_premium"))
        media_requires_private = target_is_premium or series_is_premium
        was_premium = bool(current.get("is_premium", False))
        if media_requires_private and (not was_premium or not str(current.get("video_url") or "").startswith(f"storage://{PREMIUM_STORAGE_BUCKET}/")):
            ensure_premium_storage_bucket(db)
            values["video_url"] = copy_public_media_to_private(db, values.get("video_url", current.get("video_url")), "video_url")
            subtitle_value = values.get("subtitle_url", current.get("subtitle_url"))
            if subtitle_value:
                values["subtitle_url"] = copy_public_media_to_private(db, subtitle_value, "subtitle_url")
            track_result = db.table("episode_audio_tracks").select("id, video_url, subtitle_url").eq("episode_id", episode_id).execute()
            for track in track_result.data or []:
                track_update = {"video_url": copy_public_media_to_private(db, track.get("video_url"), "audio track video")}
                if track.get("subtitle_url"):
                    track_update["subtitle_url"] = copy_public_media_to_private(db, track["subtitle_url"], "audio track subtitle")
                db.table("episode_audio_tracks").update(track_update).eq("id", track["id"]).execute()
        elif media_requires_private:
            validate_private_episode_media(values, require_video="video_url" in values)
        if "episode_number" in values:
            duplicate = (
                db.table("episodes")
                .select("id")
                .eq("series_id", current["series_id"])
                .eq("episode_number", values["episode_number"])
                .neq("id", episode_id)
                .limit(1)
                .execute()
            )
            if duplicate.data:
                raise HTTPException(
                    status_code=409,
                    detail="This episode number already exists"
                )
        result = (
            db.table("episodes")
            .update(values)
            .eq("id", episode_id)
            .execute()
        )
        if not result.data:
            raise HTTPException(
                status_code=404,
                detail="Episode not found"
            )
        updated = result.data[0]
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": admin["id"],
            "action": "episode_updated",
            "details": {
                "episode_id": episode_id,
                "fields": list(values.keys())
            }
        }).execute()
        return {
            "ok": True,
            "episode": updated
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Episode update failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to update episode"
        )
@app.delete("/admin/episodes/{episode_id}")
def delete_episode(
    episode_id: int,
    owner: dict = Depends(get_owner_user)
):
    db = get_supabase()
    try:
        existing = (
            db.table("episodes")
            .select("id, series_id, episode_number, title")
            .eq("id", episode_id)
            .limit(1)
            .execute()
        )
        if not existing.data:
            raise HTTPException(
                status_code=404,
                detail="Episode not found"
            )
        episode_record = existing.data[0]
        db.table("episodes").delete().eq(
            "id", episode_id
        ).execute()
        sync_series_episodes_count(db, str(episode_record["series_id"]))
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": owner["id"],
            "action": "episode_deleted",
            "details": {
                "episode_id": episode_id,
                "series_id": episode_record.get("series_id"),
                "episode_number": episode_record.get("episode_number"),
                "title": episode_record.get("title")
            }
        }).execute()
        return {
            "ok": True,
            "message": "Episode deleted"
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Episode deletion failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to delete episode"
        )
# MULTI-LANGUAGE EPISODE AUDIO TRACKS
SUPPORTED_AUDIO_LANGUAGES = {"ru", "en", "fr", "es"}

class EpisodeAudioTrackRequest(BaseModel):
    language_code: str
    video_url: str
    subtitle_url: str = ""
    is_default: bool = False

def validate_audio_track_values(values: dict):
    language = str(values.get("language_code") or "").strip().lower()
    if language not in SUPPORTED_AUDIO_LANGUAGES:
        raise HTTPException(status_code=400, detail="Unsupported audio language")
    values["language_code"] = language
    video_url = str(values.get("video_url") or "").strip()
    subtitle_url = str(values.get("subtitle_url") or "").strip()
    if not video_url or len(video_url) > 2048:
        raise HTTPException(status_code=400, detail="A valid video URL is required")
    if len(subtitle_url) > 2048:
        raise HTTPException(status_code=400, detail="Subtitle URL is too long")
    values["video_url"] = video_url
    values["subtitle_url"] = subtitle_url or None
    return values

PREMIUM_STORAGE_BUCKET = "minidrama-premium"

def validate_private_media_reference(value, field_name, allow_empty=False):
    reference = str(value or "").strip()
    if not reference and allow_empty:
        return ""
    prefix = f"storage://{PREMIUM_STORAGE_BUCKET}/"
    if not reference.startswith(prefix):
        raise HTTPException(
            status_code=400,
            detail=f"{field_name} must reference private Premium storage"
        )
    object_path = reference[len(prefix):]
    if (
        not object_path
        or object_path.startswith("/")
        or any(part in {"", ".", ".."} for part in object_path.split("/"))
        or len(reference) > 2048
    ):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid private {field_name} reference"
        )
    return reference

def validate_private_episode_media(values, require_video=True):
    if "video_url" in values or require_video:
        values["video_url"] = validate_private_media_reference(
            values.get("video_url"), "video_url"
        )
    if "subtitle_url" in values:
        values["subtitle_url"] = validate_private_media_reference(
            values.get("subtitle_url"), "subtitle_url", allow_empty=True
        ) or None
    return values
SIGNED_PLAYBACK_URL_SECONDS = 300

def ensure_premium_storage_bucket(db):
    # Supabase Free currently has a 50 MB global upload limit.
    bucket_file_size_limit = 50 * 1024 * 1024
    try:
        db.storage.create_bucket(
            PREMIUM_STORAGE_BUCKET,
            options={
                "public": False,
                "allowed_mime_types": [
                    "video/mp4",
                    "video/quicktime",
                    "video/x-m4v",
                    "video/webm",
                    "text/vtt",
                ],
                "file_size_limit": bucket_file_size_limit,
            },
        )
    except Exception as exc:
        message = str(exc).lower()
        if "exist" not in message and "duplicate" not in message:
            raise

    # Never issue signed uploads unless the bucket is confirmed private.
    bucket = db.storage.get_bucket(PREMIUM_STORAGE_BUCKET)
    is_public = (
        bucket.get("public")
        if isinstance(bucket, dict)
        else getattr(bucket, "public", None)
    )
    if is_public is not False:
        raise RuntimeError(
            f"Storage bucket {PREMIUM_STORAGE_BUCKET} must exist and be private"
        )



def copy_public_media_to_private(db, raw_url, field_name):
    """Copy an existing public MiniDrama asset into the private Premium bucket."""
    value = str(raw_url or "").strip()
    prefix = f"storage://{PREMIUM_STORAGE_BUCKET}/"
    if value.startswith(prefix):
        return validate_private_media_reference(value, field_name)
    parsed = urlparse(value)
    expected_hosts = {urlparse(SUPABASE_URL).netloc, urlparse(SUPABASE_URL.replace(".supabase.co", ".storage.supabase.co")).netloc}
    marker = "/storage/v1/object/public/"
    if parsed.scheme != "https" or parsed.netloc not in expected_hosts or marker not in parsed.path:
        raise HTTPException(status_code=400, detail=f"{field_name} must be an existing MiniDrama public Storage URL; re-upload external media first")
    bucket_and_path = parsed.path.split(marker, 1)[1]
    source_bucket, separator, encoded_path = bucket_and_path.partition("/")
    if not separator or source_bucket != STORAGE_BUCKET:
        raise HTTPException(status_code=400, detail=f"{field_name} is not stored in the public MiniDrama bucket")
    source_path = unquote(encoded_path)
    if not source_path or any(part in {"", ".", ".."} for part in source_path.split("/")):
        raise HTTPException(status_code=400, detail=f"Invalid {field_name} storage path")
    ensure_premium_storage_bucket(db)
    destination_path = f"premium-migrated/{uuid4().hex}/{os.path.basename(source_path)}"
    endpoint = SUPABASE_URL.rstrip("/") + "/storage/v1/object/copy"
    payload = {
        "bucketId": STORAGE_BUCKET,
        "sourceKey": source_path,
        "destinationBucket": PREMIUM_STORAGE_BUCKET,
        "destinationKey": destination_path,
    }
    request = urllib.request.Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            if response.status not in (200, 201):
                raise RuntimeError("Storage copy did not succeed")
    except Exception:
        logger.exception("Premium media copy failed for %s", field_name)
        raise HTTPException(status_code=502, detail=f"Unable to move {field_name} into private storage")
    return f"storage://{PREMIUM_STORAGE_BUCKET}/{destination_path}"

def resolve_playback_asset(db, raw_value, is_premium):
    value = str(raw_value or "").strip()
    if not value:
        return ""
    if value.startswith("storage://"):
        bucket_path = value[len("storage://"): ]
        bucket, sep, path = bucket_path.partition("/")
        if not sep or bucket != PREMIUM_STORAGE_BUCKET or not path or ".." in path.split("/"):
            raise HTTPException(status_code=400, detail="Invalid private media reference")
        try:
            signed = db.storage.from_(bucket).create_signed_url(path, SIGNED_PLAYBACK_URL_SECONDS)
            url = signed.get("signedURL") or signed.get("signedUrl") if isinstance(signed, dict) else getattr(signed, "signed_url", None)
            if not url:
                raise RuntimeError("Signed URL missing")
            return url
        except Exception:
            logger.exception("Private media URL signing failed")
            raise HTTPException(status_code=502, detail="Unable to prepare private media")
    if is_premium:
        raise HTTPException(status_code=409, detail="Premium media must be migrated to private storage before playback")
    return value

def require_testing_preview_access(db, series_record, authorization):
    if not authorization.startswith("tma "):
        raise HTTPException(status_code=404, detail="Episode is not published")
    preview_user = validate_telegram_init_data(authorization[4:].strip())
    preview_user_id = str(preview_user["id"])
    is_preview_admin = preview_user_id == OWNER_TELEGRAM_ID and bool(OWNER_TELEGRAM_ID)
    if not is_preview_admin:
        admin_check = db.table("admin_users").select("telegram_id").eq("telegram_id", preview_user_id).eq("role", "admin").limit(1).execute()
        is_preview_admin = bool(admin_check.data)
    if not is_preview_admin and series_record.get("partner_id"):
        partner_id = str(series_record["partner_id"])
        member_check = db.table("partner_members").select("member_role").eq("partner_id", partner_id).eq("telegram_user_id", preview_user_id).eq("status", "active").limit(1).execute()
        profile_check = db.table("partner_profiles").select("id").eq("id", partner_id).eq("status", "active").limit(1).execute()
        is_preview_admin = bool(member_check.data and profile_check.data)
    if not is_preview_admin:
        raise HTTPException(status_code=404, detail="Episode is not published")


def get_playback_payload(db, episode_id, authorization=""):
    episode_result = db.table("episodes").select("id, series_id, video_url, subtitle_url, is_premium").eq("id", episode_id).limit(1).execute()
    if not episode_result.data:
        raise HTTPException(status_code=404, detail="Episode not found")
    episode = episode_result.data[0]
    series_result = db.table("series").select("is_premium, status, partner_id").eq("id", episode["series_id"]).limit(1).execute()
    if not series_result.data:
        raise HTTPException(status_code=404, detail="Series not found")
    series_status = str(series_result.data[0].get("status") or "").strip().lower()
    series_record = series_result.data[0]
    if series_status in {"draft", "pending", "rejected", "archived"}:
        raise HTTPException(status_code=404, detail="Episode is not published")
    has_testing_preview_access = False
    if series_status == "testing":
        require_testing_preview_access(db, series_record, authorization)
        has_testing_preview_access = True
    is_premium = bool(episode.get("is_premium")) or bool(series_record.get("is_premium"))
    if is_premium and not has_testing_preview_access:
        if not authorization.startswith("tma "):
            raise HTTPException(status_code=401, detail="Telegram authorization required")
        user = validate_telegram_init_data(authorization[4:].strip())
        now = datetime.now(timezone.utc).isoformat()
        entitlement = db.table("user_subscriptions").select("id").eq("telegram_user_id", str(user["id"])).eq("status", "active").gt("expires_at", now).limit(1).execute()
        if not entitlement.data:
            raise HTTPException(status_code=403, detail="Active Premium subscription required")
    track_result = db.table("episode_audio_tracks").select("id, episode_id, language_code, video_url, subtitle_url, is_default").eq("episode_id", episode_id).order("language_code").execute()
    tracks = []
    for item in track_result.data or []:
        tracks.append({**item, "video_url": resolve_playback_asset(db, item.get("video_url"), is_premium), "subtitle_url": resolve_playback_asset(db, item.get("subtitle_url"), is_premium) if item.get("subtitle_url") else ""})
    return {"ok": True, "episode_id": episode_id, "video_url": resolve_playback_asset(db, episode.get("video_url"), is_premium), "subtitle_url": resolve_playback_asset(db, episode.get("subtitle_url"), is_premium) if episode.get("subtitle_url") else "", "audio_tracks": tracks, "is_premium": is_premium}

@app.get("/series/{series_id}/episodes/premium-status")
def get_series_episode_premium_status(
    series_id: UUID,
    authorization: str = Header(default="")
):
    db = get_supabase()
    try:
        series_result = (
            db.table("series")
            .select("id, status, partner_id")
            .eq("id", str(series_id))
            .limit(1)
            .execute()
        )
        if not series_result.data:
            raise HTTPException(status_code=404, detail="Series not found")
        series_record = series_result.data[0]
        status = str(series_record.get("status") or "published").strip().lower()
        if status in {"draft", "pending", "rejected", "archived"}:
            raise HTTPException(status_code=404, detail="Series is not published")
        if status == "testing":
            require_testing_preview_access(db, series_record, authorization)
        result = (
            db.table("episodes")
            .select("episode_number, is_premium")
            .eq("series_id", str(series_id))
            .order("episode_number")
            .execute()
        )
        return {
            "ok": True,
            "items": [
                {
                    "episode_number": int(item["episode_number"]),
                    "is_premium": series_is_premium or bool(item.get("is_premium"))
                }
                for item in (result.data or [])
            ]
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Series Premium episode status loading failed")
        raise HTTPException(status_code=500, detail="Unable to load episode Premium status")


@app.get("/series/{series_id}/episodes/{episode_number}/metadata")
def get_episode_metadata(
    series_id: UUID,
    episode_number: int,
    authorization: str = Header(default="")
):
    db = get_supabase()
    try:
        series_result = (
            db.table("series")
            .select("id, status, partner_id")
            .eq("id", str(series_id))
            .limit(1)
            .execute()
        )
        if not series_result.data:
            raise HTTPException(status_code=404, detail="Series not found")
        series_record = series_result.data[0]
        status = str(series_record.get("status") or "published").strip().lower()
        if status in {"draft", "pending", "rejected", "archived"}:
            raise HTTPException(status_code=404, detail="Series is not published")
        if status == "testing":
            require_testing_preview_access(db, series_record, authorization)
        series_premium_result = db.table("series").select("is_premium").eq("id", str(series_id)).limit(1).execute()
        series_is_premium = bool(series_premium_result.data and series_premium_result.data[0].get("is_premium"))
        episode_result = (
            db.table("episodes")
            .select("id, is_premium")
            .eq("series_id", str(series_id))
            .eq("episode_number", episode_number)
            .limit(1)
            .execute()
        )
        if not episode_result.data:
            raise HTTPException(status_code=404, detail="Episode not found")
        series_premium_result = db.table("series").select("is_premium").eq("id", str(series_id)).limit(1).execute()
        series_is_premium = bool(series_premium_result.data and series_premium_result.data[0].get("is_premium"))
        return {"ok": True, "id": episode_result.data[0]["id"], "is_premium": series_is_premium or bool(episode_result.data[0].get("is_premium"))}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Episode metadata lookup failed")
        raise HTTPException(status_code=500, detail="Unable to load episode metadata")


@app.get("/episodes/{episode_id}/playback")
def get_episode_playback(episode_id: int, authorization: str = Header(default="")):
    db = get_supabase()
    try:
        return get_playback_payload(db, episode_id, authorization)
    except HTTPException:
        raise
    except Exception:
        logger.exception("Episode playback authorization failed")
        raise HTTPException(status_code=500, detail="Unable to prepare episode playback")

@app.get("/episodes/{episode_id}/audio-tracks")
def get_episode_audio_tracks(episode_id: int, authorization: str = Header(default="")):
    db = get_supabase()
    try:
        playback = get_playback_payload(db, episode_id, authorization)
        return {"ok": True, "audio_tracks": playback["audio_tracks"]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Episode audio tracks loading failed")
        raise HTTPException(status_code=500, detail="Unable to load audio tracks")

@app.get("/partner/episodes/{episode_id}/audio-tracks")
def partner_get_episode_audio_tracks(
    episode_id: int,
    partner_id: UUID,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    try:
        role = get_active_partner_context(db, partner_id, str(user["id"]))
        require_partner_content_role(role)
        episode = (
            db.table("episodes")
            .select("id, series_id")
            .eq("id", episode_id)
            .limit(1)
            .execute()
        )
        if not episode.data:
            raise HTTPException(status_code=404, detail="Episode not found")
        series = (
            db.table("series")
            .select("id")
            .eq("id", episode.data[0]["series_id"])
            .eq("partner_id", str(partner_id))
            .limit(1)
            .execute()
        )
        if not series.data:
            raise HTTPException(status_code=404, detail="Partner episode not found")
        result = (
            db.table("episode_audio_tracks")
            .select("*")
            .eq("episode_id", episode_id)
            .order("is_default", desc=True)
            .order("language_code")
            .execute()
        )
        return {"ok": True, "audio_tracks": result.data or []}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner episode audio tracks loading failed")
        raise HTTPException(status_code=500, detail="Unable to load partner audio tracks")


@app.get("/admin/episodes/{episode_id}/audio-tracks")
def admin_get_episode_audio_tracks(
    episode_id: int,
    admin: dict = Depends(get_admin_user)
):
    db = get_supabase()
    try:
        episode = (
            db.table("episodes")
            .select("id")
            .eq("id", episode_id)
            .limit(1)
            .execute()
        )
        if not episode.data:
            raise HTTPException(status_code=404, detail="Episode not found")
        result = (
            db.table("episode_audio_tracks")
            .select("*")
            .eq("episode_id", episode_id)
            .order("is_default", desc=True)
            .order("language_code")
            .execute()
        )
        return {"ok": True, "audio_tracks": result.data or []}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Admin episode audio tracks loading failed")
        raise HTTPException(status_code=500, detail="Unable to load audio tracks")


@app.post("/admin/episodes/{episode_id}/audio-tracks")
def save_episode_audio_track(
    episode_id: int,
    request: EpisodeAudioTrackRequest,
    admin: dict = Depends(get_admin_user)
):
    values = validate_audio_track_values(request.dict())
    db = get_supabase()
    try:
        episode = (
            db.table("episodes")
            .select("id, series_id, episode_number, is_premium")
            .eq("id", episode_id)
            .limit(1)
            .execute()
        )
        if not episode.data:
            raise HTTPException(status_code=404, detail="Episode not found")
        series_record = db.table("series").select("is_premium").eq("id", episode.data[0]["series_id"]).limit(1).execute()
        media_requires_private = bool(episode.data[0].get("is_premium")) or bool(series_record.data and series_record.data[0].get("is_premium"))
        if media_requires_private:
            ensure_premium_storage_bucket(db)
            values["video_url"] = validate_private_media_reference(values["video_url"], "video_url")
            values["subtitle_url"] = validate_private_media_reference(values.get("subtitle_url"), "subtitle_url", allow_empty=True) or None
        if values["is_default"]:
            db.table("episode_audio_tracks").update({"is_default": False}).eq("episode_id", episode_id).execute()
        existing = (
            db.table("episode_audio_tracks")
            .select("id")
            .eq("episode_id", episode_id)
            .eq("language_code", values["language_code"])
            .limit(1)
            .execute()
        )
        if existing.data:
            saved = (
                db.table("episode_audio_tracks")
                .update({**values, "updated_at": datetime.now(timezone.utc).isoformat()})
                .eq("id", existing.data[0]["id"])
                .execute()
            )
        else:
            saved = db.table("episode_audio_tracks").insert({**values, "episode_id": episode_id}).execute()
        if not saved.data:
            raise HTTPException(status_code=500, detail="Audio track was not saved")
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": admin["id"],
            "action": "episode_audio_track_saved",
            "details": {"episode_id": episode_id, "language_code": values["language_code"]}
        }).execute()
        return {"ok": True, "audio_track": saved.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Episode audio track save failed")
        raise HTTPException(status_code=500, detail="Unable to save audio track")

@app.delete("/admin/episodes/{episode_id}/audio-tracks/{language_code}")
def delete_episode_audio_track(
    episode_id: int,
    language_code: str,
    admin: dict = Depends(get_admin_user)
):
    language = language_code.strip().lower()
    if language not in SUPPORTED_AUDIO_LANGUAGES:
        raise HTTPException(status_code=400, detail="Unsupported audio language")
    db = get_supabase()
    try:
        result = (
            db.table("episode_audio_tracks")
            .delete()
            .eq("episode_id", episode_id)
            .eq("language_code", language)
            .execute()
        )
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": admin["id"],
            "action": "episode_audio_track_deleted",
            "details": {"episode_id": episode_id, "language_code": language}
        }).execute()
        return {"ok": True, "deleted": bool(result.data)}
    except Exception:
        logger.exception("Episode audio track deletion failed")
        raise HTTPException(status_code=500, detail="Unable to delete audio track")

# LARGE VIDEO UPLOAD
STORAGE_BUCKET = "minidrama-content"
class UploadSignRequest(BaseModel):
    series_id: UUID
    episode_number: int
    file_name: str
    content_type: str
    is_premium: bool = False
@app.post("/admin/uploads/sign")
def create_upload_signature(
    request: UploadSignRequest,
    admin: dict = Depends(get_admin_user)
):
    if not 1 <= request.episode_number <= 10000:
        raise HTTPException(
            status_code=400,
            detail="Invalid episode number"
        )
    file_name = request.file_name.strip()
    if not file_name or len(file_name) > 255:
        raise HTTPException(
            status_code=400,
            detail="Invalid file name"
        )
    extension = os.path.splitext(file_name)[1].lower()
    allowed_types = {
        ".mp4": {"video/mp4"},
        ".mov": {"video/quicktime"},
        ".m4v": {"video/x-m4v", "video/mp4"},
        ".webm": {"video/webm"},
    }
    if extension not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Unsupported video format"
        )
    content_type = request.content_type.strip().lower()
    if content_type not in allowed_types[extension]:
        raise HTTPException(
            status_code=400,
            detail="Video format and content type do not match"
        )
    db = get_supabase()
    try:
        series_result = db.table("series").select("id, is_premium").eq("id", str(request.series_id)).limit(1).execute()
        if not series_result.data:
            raise HTTPException(status_code=404, detail="Series not found")
        target_bucket = STORAGE_BUCKET
        if request.is_premium or bool(series_result.data[0].get("is_premium")):
            ensure_premium_storage_bucket(db)
            target_bucket = PREMIUM_STORAGE_BUCKET
        object_name = (
            f"series/{request.series_id}/episodes/"
            f"{request.episode_number}/{uuid4().hex}{extension}"
        )
        signed = db.storage.from_(target_bucket).create_signed_upload_url(object_name)
        if isinstance(signed, dict):
            token = signed.get("token")
        else:
            token = getattr(signed, "token", None)
        if not token:
            logger.error("Supabase did not return a signed upload token")
            raise HTTPException(
                status_code=502,
                detail="Unable to create upload token"
            )
        db.table("admin_audit_logs").insert({
            "actor_telegram_id": admin["id"],
            "action": "video_upload_token_created",
            "details": {
                "series_id": str(request.series_id),
                "episode_number": request.episode_number,
                "file_name": file_name,
                "storage_path": object_name
            }
        }).execute()
        storage_host = SUPABASE_URL.replace(
            ".supabase.co",
            ".storage.supabase.co"
        )
        return {
            "ok": True,
            "bucket": target_bucket,
            "path": object_name,
            "storage_ref": f"storage://{target_bucket}/{object_name}",
            "is_private": target_bucket == PREMIUM_STORAGE_BUCKET,
            "token": token,
            "content_type": content_type,
            "storage_host": storage_host
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Signed video upload URL creation failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to prepare video upload"
        )

# PARTNER EPISODE AND AUDIO MANAGEMENT
@app.get("/partner/series/{series_id}/episodes")
def list_partner_episodes(
    series_id: UUID,
    partner_id: UUID,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    try:
        get_active_partner_context(db, partner_id, str(user["id"]))
        series = db.table("series").select("id").eq("id", str(series_id)).eq("partner_id", str(partner_id)).limit(1).execute()
        if not series.data:
            raise HTTPException(status_code=404, detail="Partner series not found")
        result = db.table("episodes").select("*").eq("series_id", str(series_id)).order("episode_number").execute()
        return {"ok": True, "episodes": result.data or []}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner episode list loading failed")
        raise HTTPException(status_code=500, detail="Unable to load partner episodes")


@app.post("/partner/episodes")
def create_partner_episode(
    request: EpisodeCreateRequest,
    partner_id: UUID,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    telegram_user_id = str(user["id"])
    try:
        role = get_active_partner_context(db, partner_id, telegram_user_id)
        require_partner_content_role(role)
        values = validate_episode_values(request.dict(exclude_unset=True))
        series_id = str(values["series_id"])
        series = db.table("series").select("id").eq("id", series_id).eq("partner_id", str(partner_id)).limit(1).execute()
        if not series.data:
            raise HTTPException(status_code=404, detail="Partner series not found")
        if not values.get("title") or not values.get("video_url"):
            raise HTTPException(status_code=400, detail="Episode title and video URL are required")
        validate_private_episode_media(values)
        duplicate = db.table("episodes").select("id").eq("series_id", series_id).eq("episode_number", values["episode_number"]).limit(1).execute()
        if duplicate.data:
            raise HTTPException(status_code=409, detail="This episode number already exists")
        created = db.table("episodes").insert(values).execute()
        if not created.data:
            raise HTTPException(status_code=500, detail="Episode was not created")
        sync_series_episodes_count(db, series_id)
        partner_audit(db, telegram_user_id, "partner_episode_created", {
            "partner_id": str(partner_id), "series_id": series_id,
            "episode_id": created.data[0].get("id")
        })
        return {"ok": True, "episode": created.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner episode creation failed")
        raise HTTPException(status_code=500, detail="Unable to create partner episode")


@app.put("/partner/episodes/{episode_id}")
def update_partner_episode(
    episode_id: int,
    partner_id: UUID,
    request: EpisodeUpdateRequest,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    telegram_user_id = str(user["id"])
    try:
        role = get_active_partner_context(db, partner_id, telegram_user_id)
        require_partner_content_role(role)
        existing = db.table("episodes").select("*").eq("id", episode_id).limit(1).execute()
        if not existing.data:
            raise HTTPException(status_code=404, detail="Episode not found")
        current = existing.data[0]
        series = db.table("series").select("id").eq("id", current["series_id"]).eq("partner_id", str(partner_id)).limit(1).execute()
        if not series.data:
            raise HTTPException(status_code=404, detail="Partner episode not found")
        values = validate_episode_values(request.dict(exclude_unset=True))
        if not values:
            raise HTTPException(status_code=400, detail="No changes provided")
        validate_private_episode_media(values, require_video="video_url" in values)
        if "episode_number" in values:
            duplicate = db.table("episodes").select("id").eq("series_id", current["series_id"]).eq("episode_number", values["episode_number"]).neq("id", episode_id).limit(1).execute()
            if duplicate.data:
                raise HTTPException(status_code=409, detail="This episode number already exists")
        updated = db.table("episodes").update(values).eq("id", episode_id).execute()
        if not updated.data:
            raise HTTPException(status_code=404, detail="Episode not found")
        partner_audit(db, telegram_user_id, "partner_episode_updated", {
            "partner_id": str(partner_id), "series_id": current["series_id"],
            "episode_id": episode_id, "fields": list(values.keys())
        })
        return {"ok": True, "episode": updated.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner episode update failed")
        raise HTTPException(status_code=500, detail="Unable to update partner episode")


@app.delete("/partner/episodes/{episode_id}")
def delete_partner_episode(
    episode_id: int,
    partner_id: UUID,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    telegram_user_id = str(user["id"])
    try:
        role = get_active_partner_context(db, partner_id, telegram_user_id)
        require_partner_content_role(role, allow_delete=True)
        existing = db.table("episodes").select("id, series_id, episode_number, title").eq("id", episode_id).limit(1).execute()
        if not existing.data:
            raise HTTPException(status_code=404, detail="Episode not found")
        episode = existing.data[0]
        series = db.table("series").select("id").eq("id", episode["series_id"]).eq("partner_id", str(partner_id)).limit(1).execute()
        if not series.data:
            raise HTTPException(status_code=404, detail="Partner episode not found")
        db.table("episodes").delete().eq("id", episode_id).execute()
        sync_series_episodes_count(db, str(episode["series_id"]))
        partner_audit(db, telegram_user_id, "partner_episode_deleted", {
            "partner_id": str(partner_id), "series_id": episode["series_id"],
            "episode_id": episode_id, "episode_number": episode.get("episode_number")
        })
        return {"ok": True, "message": "Partner episode deleted"}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner episode deletion failed")
        raise HTTPException(status_code=500, detail="Unable to delete partner episode")


@app.post("/partner/episodes/{episode_id}/audio-tracks")
def save_partner_episode_audio_track(
    episode_id: int,
    partner_id: UUID,
    request: EpisodeAudioTrackRequest,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    telegram_user_id = str(user["id"])
    try:
        role = get_active_partner_context(db, partner_id, telegram_user_id)
        require_partner_content_role(role)
        episode = db.table("episodes").select("id, series_id").eq("id", episode_id).limit(1).execute()
        if not episode.data:
            raise HTTPException(status_code=404, detail="Episode not found")
        series = db.table("series").select("id").eq("id", episode.data[0]["series_id"]).eq("partner_id", str(partner_id)).limit(1).execute()
        if not series.data:
            raise HTTPException(status_code=404, detail="Partner episode not found")
        values = validate_audio_track_values(request.dict())
        values["video_url"] = validate_private_media_reference(values["video_url"], "video_url")
        values["subtitle_url"] = validate_private_media_reference(values.get("subtitle_url"), "subtitle_url", allow_empty=True) or None
        if values["is_default"]:
            db.table("episode_audio_tracks").update({"is_default": False}).eq("episode_id", episode_id).execute()
        existing = db.table("episode_audio_tracks").select("id").eq("episode_id", episode_id).eq("language_code", values["language_code"]).limit(1).execute()
        if existing.data:
            saved = db.table("episode_audio_tracks").update({**values, "updated_at": datetime.now(timezone.utc).isoformat()}).eq("id", existing.data[0]["id"]).execute()
        else:
            saved = db.table("episode_audio_tracks").insert({**values, "episode_id": episode_id}).execute()
        if not saved.data:
            raise HTTPException(status_code=500, detail="Audio track was not saved")
        partner_audit(db, telegram_user_id, "partner_episode_audio_track_saved", {
            "partner_id": str(partner_id), "episode_id": episode_id,
            "language_code": values["language_code"]
        })
        return {"ok": True, "audio_track": saved.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner audio track save failed")
        raise HTTPException(status_code=500, detail="Unable to save partner audio track")


@app.delete("/partner/episodes/{episode_id}/audio-tracks/{language_code}")
def delete_partner_episode_audio_track(
    episode_id: int,
    language_code: str,
    partner_id: UUID,
    user: dict = Depends(get_telegram_user)
):
    language = language_code.strip().lower()
    if language not in SUPPORTED_AUDIO_LANGUAGES:
        raise HTTPException(status_code=400, detail="Unsupported audio language")
    db = get_supabase()
    try:
        role = get_active_partner_context(db, partner_id, str(user["id"]))
        require_partner_content_role(role)
        episode = db.table("episodes").select("id, series_id").eq("id", episode_id).limit(1).execute()
        if not episode.data:
            raise HTTPException(status_code=404, detail="Episode not found")
        series = db.table("series").select("id").eq("id", episode.data[0]["series_id"]).eq("partner_id", str(partner_id)).limit(1).execute()
        if not series.data:
            raise HTTPException(status_code=404, detail="Partner episode not found")
        deleted = db.table("episode_audio_tracks").delete().eq("episode_id", episode_id).eq("language_code", language).execute()
        partner_audit(db, str(user["id"]), "partner_episode_audio_track_deleted", {
            "partner_id": str(partner_id), "episode_id": episode_id,
            "language_code": language
        })
        return {"ok": True, "deleted": bool(deleted.data)}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner audio track deletion failed")
        raise HTTPException(status_code=500, detail="Unable to delete partner audio track")


@app.post("/partner/uploads/sign")
def create_partner_upload_signature(
    request: UploadSignRequest,
    partner_id: UUID,
    user: dict = Depends(get_telegram_user)
):
    if not 1 <= request.episode_number <= 10000:
        raise HTTPException(status_code=400, detail="Invalid episode number")
    file_name = request.file_name.strip()
    if not file_name or len(file_name) > 255:
        raise HTTPException(status_code=400, detail="Invalid file name")
    extension = os.path.splitext(file_name)[1].lower()
    allowed_types = {
        ".mp4": {"video/mp4"}, ".mov": {"video/quicktime"},
        ".m4v": {"video/x-m4v", "video/mp4"}, ".webm": {"video/webm"}
    }
    if extension not in allowed_types:
        raise HTTPException(status_code=400, detail="Unsupported video format")
    content_type = request.content_type.strip().lower()
    if content_type not in allowed_types[extension]:
        raise HTTPException(status_code=400, detail="Video format and content type do not match")
    db = get_supabase()
    try:
        role = get_active_partner_context(db, partner_id, str(user["id"]))
        require_partner_content_role(role)
        series = db.table("series").select("id").eq("id", str(request.series_id)).eq("partner_id", str(partner_id)).limit(1).execute()
        if not series.data:
            raise HTTPException(status_code=404, detail="Partner series not found")
        ensure_premium_storage_bucket(db)
        object_name = f"partners/{partner_id}/series/{request.series_id}/episodes/{request.episode_number}/{uuid4().hex}{extension}"
        signed = db.storage.from_(PREMIUM_STORAGE_BUCKET).create_signed_upload_url(object_name)
        token = signed.get("token") if isinstance(signed, dict) else getattr(signed, "token", None)
        if not token:
            raise HTTPException(status_code=502, detail="Unable to create upload token")
        partner_audit(db, str(user["id"]), "partner_video_upload_token_created", {
            "partner_id": str(partner_id), "series_id": str(request.series_id),
            "episode_number": request.episode_number, "storage_path": object_name
        })
        return {"ok": True, "bucket": PREMIUM_STORAGE_BUCKET, "path": object_name, "storage_ref": f"storage://{PREMIUM_STORAGE_BUCKET}/{object_name}", "token": token, "content_type": content_type}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner signed upload URL creation failed")
        raise HTTPException(status_code=500, detail="Unable to prepare partner video upload")


# HEALTH
@app.get("/health")
def health():
    return {
        "ok": True,
        "service": "minidrama-api",
        "version": "0.7.0"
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
# VIDEO PLAY EVENTS

class VideoPlayEventRequest(BaseModel):
    series_id: UUID
    episode_number: int

class PartnerWatchSessionStartRequest(BaseModel):
    series_id: UUID
    episode_number: int


class PartnerWatchHeartbeatRequest(BaseModel):
    session_id: UUID
    playback_position: float
    is_playing: bool


@app.post("/partner-watch-sessions/start")
def start_partner_watch_session(
    payload: PartnerWatchSessionStartRequest,
    request: Request,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    user_id = str(user["id"])
    try:
        series_result = (
            db.table("series")
            .select("id, partner_id")
            .eq("id", str(payload.series_id))
            .limit(1)
            .execute()
        )
        if not series_result.data or not series_result.data[0].get("partner_id"):
            return {"ok": True, "tracked": False, "reason": "not_partner_content"}

        series = series_result.data[0]
        episode_result = (
            db.table("episodes")
            .select("id, duration_seconds")
            .eq("series_id", str(payload.series_id))
            .eq("episode_number", payload.episode_number)
            .limit(1)
            .execute()
        )
        if not episode_result.data:
            raise HTTPException(status_code=404, detail="Episode not found")

        now = datetime.now(timezone.utc).isoformat()
        subscription_result = (
            db.table("user_subscriptions")
            .select("id")
            .eq("telegram_user_id", user_id)
            .eq("status", "active")
            .lte("started_at", now)
            .gt("expires_at", now)
            .order("expires_at", desc=True)
            .limit(1)
            .execute()
        )
        if not subscription_result.data:
            return {"ok": True, "tracked": False, "reason": "premium_required"}

        country_code = (request.headers.get("x-vercel-ip-country") or "").strip().upper()
        if len(country_code) != 2 or not country_code.isalpha() or country_code == "XX":
            country_code = None

        created = db.table("partner_watch_sessions").insert({
            "partner_id": series["partner_id"],
            "series_id": str(payload.series_id),
            "episode_id": episode_result.data[0]["id"],
            "telegram_user_id": user_id,
            "is_premium_viewer": True,
            "country_code": country_code,
            "started_at": now,
            "last_heartbeat_at": now,
            "last_playback_position": 0,
            "is_playing": False
        }).execute()
        if not created.data:
            raise HTTPException(status_code=500, detail="Unable to create watch session")
        return {
            "ok": True,
            "tracked": True,
            "session_id": created.data[0]["id"],
            "minimum_qualified_seconds": 60
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Partner watch session start failed")
        raise HTTPException(status_code=500, detail="Unable to start partner watch session")


@app.post("/partner-watch-sessions/heartbeat")
def partner_watch_session_heartbeat(
    payload: PartnerWatchHeartbeatRequest,
    user: dict = Depends(get_telegram_user)
):
    if payload.playback_position < 0 or payload.playback_position > 86400:
        raise HTTPException(status_code=422, detail="Invalid playback position")
    db = get_supabase()
    try:
        result = db.rpc("record_partner_watch_heartbeat", {
            "p_session_id": str(payload.session_id),
            "p_telegram_user_id": str(user["id"]),
            "p_position": payload.playback_position,
            "p_is_playing": payload.is_playing
        }).execute()
        data = result.data
        if isinstance(data, list) and data:
            data = data[0]
        return data or {"ok": True}
    except Exception as error:
        message = str(error).lower()
        if "watch session not found" in message:
            raise HTTPException(status_code=404, detail="Watch session not found")
        if "invalid playback position" in message:
            raise HTTPException(status_code=422, detail="Invalid playback position")
        logger.exception("Partner watch heartbeat failed")
        raise HTTPException(status_code=500, detail="Unable to record partner watch progress")



@app.post("/video-play-events")
def record_video_play_event(
    request: VideoPlayEventRequest,
    user: dict = Depends(get_telegram_user)
):
    if not 1 <= request.episode_number <= 10000:
        raise HTTPException(
            status_code=400,
            detail="Invalid episode number"
        )
    db = get_supabase()
    try:
        series_id = str(request.series_id)
        series_owner = db.table("series").select("partner_id").eq("id", series_id).limit(1).execute()
        episode_result = (
            db.table("episodes")
            .select("id")
            .eq("series_id", series_id)
            .eq("episode_number", request.episode_number)
            .limit(1)
            .execute()
        )
        if not episode_result.data:
            raise HTTPException(
                status_code=404,
                detail="Episode not found"
            )
        db.table("video_play_events").insert({
            "user_id": str(user["id"]),
            "series_id": series_id,
            "episode_number": request.episode_number,
            "partner_id": (series_owner.data[0].get("partner_id") if series_owner.data else None)
        }).execute()
        return {"ok": True}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Video play event recording failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to record video play"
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
        db.table("watch_history").upsert(
            {
                "user_id": user_id,
                "series_id": str(payload["series_id"]),
                "episode_number": int(payload["episode_number"]),
                "progress_seconds": max(
                    0, int(payload["progress_seconds"])
                )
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
        progress = (
            result.data[0]["progress_seconds"] or 0
            if result.data else 0
        )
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

# REGIONAL PRICING AND USER COUNTRY
DEFAULT_REGION_CODE = "default"

def get_user_region(db, user_id: str, request: Request | None = None):
    """
    Resolve Premium pricing from the Vercel edge country header only.
    User-editable profile values are never trusted for pricing.
    Unavailable or unmapped countries use the default region.
    """
    detected_country = None
    if request is not None:
        candidate = (request.headers.get("x-vercel-ip-country") or "").strip().upper()
        if len(candidate) == 2 and candidate.isalpha() and candidate != "XX":
            detected_country = candidate

    region_code = DEFAULT_REGION_CODE
    if detected_country:
        mapped = (
            db.table("region_country_map")
            .select("region_code")
            .eq("country_code", detected_country)
            .limit(1)
            .execute()
        )
        if mapped.data:
            region_code = mapped.data[0]["region_code"]
        else:
            detected_country = None

    resolved = {
        "country_code": detected_country,
        "region_code": region_code,
        # Keep the value within the database CHECK constraint. "suggested"
        # describes IP-derived location; it is not a verified billing country.
        "country_source": "suggested"
    }
    # Snapshot for display/analytics only. It is never read to set prices.
    db.table("user_region_profiles").upsert({
        "telegram_user_id": user_id,
        **resolved,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }, on_conflict="telegram_user_id").execute()
    return resolved

class UserCountryUpdate(BaseModel):
    country_code: str


@app.get("/region/me")
def region_me(request: Request, user: dict = Depends(get_telegram_user)):
    db = get_supabase()
    user_id = str(user["id"])
    try:
        region = get_user_region(db, user_id, request)
        group = (
            db.table("regional_groups")
            .select("region_code,name")
            .eq("region_code", region["region_code"])
            .limit(1)
            .execute()
        )
        return {"ok": True, **region, "region": group.data[0] if group.data else None}
    except Exception:
        logger.exception("User region lookup failed")
        raise HTTPException(status_code=500, detail="Unable to load user region")


@app.put("/region/me")
def update_user_region(payload: UserCountryUpdate, request: Request, user: dict = Depends(get_telegram_user)):
    # Validate the UI preference, but never use it to determine pricing.
    country_code = payload.country_code.strip().upper()
    if len(country_code) != 2 or not country_code.isalpha():
        raise HTTPException(status_code=422, detail="Use a two-letter ISO country code")
    db = get_supabase()
    try:
        region = get_user_region(db, str(user["id"]), request)
        group = (
            db.table("regional_groups")
            .select("region_code,name")
            .eq("region_code", region["region_code"])
            .limit(1)
            .execute()
        )
        return {
            "ok": True,
            **region,
            "region": group.data[0] if group.data else None,
            "pricing_country_locked": True
        }
    except Exception:
        logger.exception("Unable to resolve server pricing region")
        raise HTTPException(status_code=500, detail="Unable to resolve server pricing region")


@app.get("/admin/regional-pricing")
def admin_get_regional_pricing(admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    db = get_supabase()
    try:
        groups = db.table("regional_groups").select("*").order("sort_order").execute().data or []
        prices = db.table("regional_premium_prices").select("*").execute().data or []
        countries = db.table("region_country_map").select("*").order("country_name").execute().data or []
        ad_rates = db.table("regional_ad_rates").select("*").execute().data or []
        country_ad_rates = db.table("country_ad_rates").select("*").execute().data or []
        return {"ok": True, "regions": groups, "premium_prices": prices, "countries": countries, "ad_rates": ad_rates, "country_ad_rates": country_ad_rates}
    except Exception:
        logger.exception("Regional pricing lookup failed")
        raise HTTPException(status_code=500, detail="Unable to load regional pricing")


class RegionalPremiumPriceUpdate(BaseModel):
    region_code: str
    month_1: int
    month_3: int
    year_1: int


class RegionalAdRateUpdate(BaseModel):
    region_code: str
    pricing_model: str = "cpm"
    rate_per_1000_impressions: float | None = None
    fixed_campaign_rate: float | None = None
    currency: str = "USD"


class CountryAdRateUpdate(BaseModel):
    country_code: str
    pricing_model: str = "cpm"
    rate_per_1000_impressions: float | None = None
    fixed_campaign_rate: float | None = None
    currency: str = "USD"


@app.put("/admin/regional-pricing/ads/country")
def admin_update_country_ad_rate(payload: CountryAdRateUpdate, admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    country_code = payload.country_code.strip().upper()
    if len(country_code) != 2 or not country_code.isalpha():
        raise HTTPException(status_code=422, detail="Use a two-letter ISO country code")
    if payload.pricing_model not in ("cpm", "fixed_campaign") or payload.currency not in ("USD", "EUR"):
        raise HTTPException(status_code=422, detail="Unsupported advertising pricing model or currency")
    for amount in (payload.rate_per_1000_impressions, payload.fixed_campaign_rate):
        if amount is not None and (amount < 0 or amount > 100000000):
            raise HTTPException(status_code=422, detail="Advertising rate is outside the allowed range")
    db = get_supabase()
    try:
        row = {
            "country_code": country_code,
            "pricing_model": payload.pricing_model,
            "rate_per_1000_impressions": payload.rate_per_1000_impressions,
            "fixed_campaign_rate": payload.fixed_campaign_rate,
            "currency": payload.currency,
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "updated_by": admin["id"]
        }
        db.table("country_ad_rates").upsert(row, on_conflict="country_code").execute()
        return {"ok": True, "rate": row}
    except Exception:
        logger.exception("Country advertising rate update failed")
        raise HTTPException(status_code=500, detail="Unable to save country advertising rate")


@app.put("/admin/regional-pricing/ads")
def admin_update_regional_ad_rate(payload: RegionalAdRateUpdate, admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    if payload.pricing_model not in ("cpm", "fixed_campaign") or payload.currency not in ("USD", "EUR"):
        raise HTTPException(status_code=422, detail="Unsupported advertising pricing model or currency")
    for amount in (payload.rate_per_1000_impressions, payload.fixed_campaign_rate):
        if amount is not None and (amount < 0 or amount > 100000000):
            raise HTTPException(status_code=422, detail="Advertising rate is outside the allowed range")
    db = get_supabase()
    try:
        row = {
            "region_code": payload.region_code,
            "pricing_model": payload.pricing_model,
            "rate_per_1000_impressions": payload.rate_per_1000_impressions,
            "fixed_campaign_rate": payload.fixed_campaign_rate,
            "currency": payload.currency,
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "updated_by": admin["id"]
        }
        db.table("regional_ad_rates").upsert(row, on_conflict="region_code").execute()
        return {"ok": True, "rate": row}
    except Exception:
        logger.exception("Regional advertising rate update failed")
        raise HTTPException(status_code=500, detail="Unable to save regional advertising rate")


@app.put("/admin/regional-pricing/premium")
def admin_update_regional_premium_prices(payload: RegionalPremiumPriceUpdate, admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    if any(value < 0 or value > 100000000 for value in [payload.month_1, payload.month_3, payload.year_1]):
        raise HTTPException(status_code=422, detail="Premium prices are outside the allowed range")
    db = get_supabase()
    try:
        rows = [
            {"region_code": payload.region_code, "plan_code": code, "amount_stars": amount,
             "updated_at": datetime.now(timezone.utc).isoformat(), "updated_by": admin["id"]}
            for code, amount in (("month_1", payload.month_1), ("month_3", payload.month_3), ("year_1", payload.year_1))
        ]
        db.table("regional_premium_prices").upsert(rows, on_conflict="region_code,plan_code").execute()
        return {"ok": True, "region_code": payload.region_code,
                "prices": {"month_1": payload.month_1, "month_3": payload.month_3, "year_1": payload.year_1}}
    except Exception:
        logger.exception("Regional Premium price update failed")
        raise HTTPException(status_code=500, detail="Unable to save regional Premium prices")





# PREMIUM SUBSCRIPTIONS

@app.get("/premium/me")
def premium_me(request: Request, user: dict = Depends(get_telegram_user)):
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
        region = get_user_region(db, user_id, request)
        price_result = (
            db.table("regional_premium_prices")
            .select("plan_code,amount_stars")
            .eq("region_code", region["region_code"])
            .execute()
        )
        prices = {
            item["plan_code"]: int(item["amount_stars"])
            for item in (price_result.data or [])
        }
        group_result = db.table("regional_groups").select("name").eq("region_code", region["region_code"]).limit(1).execute()
        region_name = group_result.data[0]["name"] if group_result.data else "Other countries"
        return {
            "ok": True,
            "is_premium": subscription is not None,
            "subscription": subscription,
            "prices": prices,
            "region": {"country_code": region.get("country_code"), "region_code": region["region_code"], "name": region_name}
        }
    except Exception:
        logger.exception("Premium status lookup failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to load Premium status"
        )




# TELEGRAM STARS PAYMENTS

TELEGRAM_WEBHOOK_SECRET = os.getenv("TELEGRAM_WEBHOOK_SECRET", "").strip()
PREMIUM_PLAN_CODES = ("month_1", "month_3", "year_1")


def telegram_bot_api(method: str, payload: dict):
    if not BOT_TOKEN:
        raise HTTPException(status_code=503, detail="Telegram bot is not configured")
    url = f"https://api.telegram.org/bot{BOT_TOKEN}/{method}"
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            result = json.loads(response.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
        logger.exception("Telegram Bot API request failed: %s", method)
        raise HTTPException(status_code=502, detail="Telegram payment service unavailable")
    if not result.get("ok"):
        logger.error("Telegram Bot API rejected %s: %s", method, result)
        raise HTTPException(status_code=502, detail="Telegram rejected the payment request")
    return result.get("result")


class PremiumInvoiceRequest(BaseModel):
    plan_code: str


@app.post("/premium/invoice")
def create_premium_invoice(
    payload: PremiumInvoiceRequest,
    request: Request,
    user: dict = Depends(get_telegram_user)
):
    plan_code = payload.plan_code
    if plan_code not in PREMIUM_PLAN_CODES:
        raise HTTPException(status_code=422, detail="Unsupported Premium plan")

    db = get_supabase()
    user_id = str(user["id"])
    try:
        region = get_user_region(db, user_id, request)
        price_result = (
            db.table("regional_premium_prices")
            .select("amount_stars")
            .eq("region_code", region["region_code"])
            .eq("plan_code", plan_code)
            .limit(1)
            .execute()
        )
        amount = int(price_result.data[0]["amount_stars"]) if price_result.data else 0
        if amount <= 0 and region["region_code"] != DEFAULT_REGION_CODE:
            fallback = (
                db.table("regional_premium_prices")
                .select("amount_stars")
                .eq("region_code", DEFAULT_REGION_CODE)
                .eq("plan_code", plan_code)
                .limit(1)
                .execute()
            )
            amount = int(fallback.data[0]["amount_stars"]) if fallback.data else 0
    except Exception:
        logger.exception("Premium plan price lookup failed")
        raise HTTPException(status_code=503, detail="Premium pricing is unavailable")
    if amount <= 0:
        raise HTTPException(status_code=503, detail="This Premium plan is not available yet")
    try:
        pending = db.table("user_subscriptions").insert({
            "telegram_user_id": user_id,
            "plan_code": plan_code,
            "status": "pending",
            "payment_provider": "telegram_stars",
            "total_amount": amount,
            "currency": "XTR",
            "country_code": region.get("country_code"),
            "region_code": region["region_code"]
        }).execute()
        if not pending.data:
            raise RuntimeError("Pending subscription was not created")
        subscription_id = pending.data[0]["id"]
        invoice_payload = f"mdp:{subscription_id}:{user_id}:{plan_code}"
        titles = {
            "month_1": ("MiniDrama Premium", "Premium access for 1 month"),
            "month_3": ("MiniDrama Premium", "Premium access for 3 months"),
            "year_1": ("MiniDrama Premium", "Premium access for 12 months")
        }
        title, description = titles[plan_code]
        invoice_link = telegram_bot_api("createInvoiceLink", {
            "title": title,
            "description": description,
            "payload": invoice_payload,
            "provider_token": "",
            "currency": "XTR",
            "prices": [{"label": title, "amount": amount}]
        })
        return {
            "ok": True,
            "subscription_id": subscription_id,
            "invoice_url": invoice_link,
            "amount": amount,
            "currency": "XTR"
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Premium invoice creation failed")
        raise HTTPException(status_code=500, detail="Unable to create Premium invoice")




# TELEGRAM BOT WEBHOOK
TELEGRAM_WEBHOOK_SECRET = os.getenv("TELEGRAM_WEBHOOK_SECRET", "").strip()
MINIDRAMA_WEBAPP_URL = os.getenv(
    "MINIDRAMA_WEBAPP_URL",
    "https://minidrama2-ashen.vercel.app"
).strip()

BOT_TEXTS = {
    "ru": {
        "welcome": "Добро пожаловать в MiniDrama! 🎬\n\nСмотри короткие сериалы, открывай новые истории и продолжай просмотр в любое время.",
        "open": "🎬 Открыть MiniDrama",
        "language": "🌐 Язык",
        "help_button": "❔ Помощь",
        "help": "MiniDrama — платформа коротких сериалов.\n\nОткрой приложение, чтобы смотреть сериалы и управлять своим профилем.",
        "choose_language": "Выбери язык MiniDrama:"
    },
    "ky": {
        "welcome": "MiniDrama'га кош келиңиз! 🎬\n\nКыска сериалдарды көрүп, жаңы окуяларды ачыңыз.",
        "open": "🎬 MiniDrama ачуу",
        "language": "🌐 Тил",
        "help_button": "❔ Жардам",
        "help": "MiniDrama — кыска сериалдар платформасы.\n\nСериалдарды көрүү жана профилди башкаруу үчүн колдонмону ачыңыз.",
        "choose_language": "MiniDrama тилин тандаңыз:"
    },
    "en": {
        "welcome": "Welcome to MiniDrama! 🎬\n\nWatch short series, discover new stories and continue watching anytime.",
        "open": "🎬 Open MiniDrama",
        "language": "🌐 Language",
        "help_button": "❔ Help",
        "help": "MiniDrama is a short-series platform.\n\nOpen the app to watch series and manage your profile.",
        "choose_language": "Choose your MiniDrama language:"
    },
    "fr": {
        "welcome": "Bienvenue sur MiniDrama ! 🎬\n\nRegardez des mini-séries et découvrez de nouvelles histoires.",
        "open": "🎬 Ouvrir MiniDrama",
        "language": "🌐 Langue",
        "help_button": "❔ Aide",
        "help": "MiniDrama est une plateforme de mini-séries.\n\nOuvrez l’application pour regarder des séries et gérer votre profil.",
        "choose_language": "Choisissez la langue de MiniDrama :"
    },
    "es": {
        "welcome": "¡Bienvenido a MiniDrama! 🎬\n\nMira miniseries, descubre nuevas historias y continúa viendo cuando quieras.",
        "open": "🎬 Abrir MiniDrama",
        "language": "🌐 Idioma",
        "help_button": "❔ Ayuda",
        "help": "MiniDrama es una plataforma de miniseries.\n\nAbre la aplicación para ver series y administrar tu perfil.",
        "choose_language": "Elige el idioma de MiniDrama:"
    }
}


def telegram_api(method: str, payload: dict):
    if not BOT_TOKEN:
        logger.error("Telegram bot token is not configured")
        return None

    request = urllib.request.Request(
        f"https://api.telegram.org/bot{BOT_TOKEN}/{method}",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    try:
        with urllib.request.urlopen(request, timeout=8) as response:
            result = json.loads(response.read().decode("utf-8"))
            return result if result.get("ok") else None
    except Exception:
        logger.exception("Telegram API call failed: %s", method)
        return None


def send_telegram_message(chat_id: int, text: str, reply_markup: dict | None = None):
    payload = {
        "chat_id": chat_id,
        "text": text,
        "disable_web_page_preview": True
    }
    if reply_markup:
        payload["reply_markup"] = reply_markup
    return telegram_api("sendMessage", payload) is not None


def telegram_main_menu(language: str):
    language = language if language in BOT_TEXTS else "ru"
    texts = BOT_TEXTS[language]
    return {
        "inline_keyboard": [
            [{
                "text": texts["open"],
                "web_app": {"url": MINIDRAMA_WEBAPP_URL}
            }],
            [
                {"text": texts["language"], "callback_data": f"bot:language:{language}"},
                {"text": texts["help_button"], "callback_data": f"bot:help:{language}"}
            ]
        ]
    }


def telegram_set_chat_language(chat_id: int, language: str):
    language = language if language in BOT_TEXTS else "ru"
    texts = BOT_TEXTS[language]
    commands = [
        {"command": "start", "description": texts["open"][:32]},
        {"command": "menu", "description": "Главное меню" if language == "ru" else "Main menu" if language == "en" else "Башкы меню" if language == "ky" else "Menu principal"},
        {"command": "help", "description": texts["help_button"][:32]},
        {"command": "language", "description": texts["language"][:32]}
    ]
    telegram_api("setMyCommands", {
        "commands": commands,
        "scope": {"type": "chat", "chat_id": chat_id}
    })
    telegram_api("setChatMenuButton", {
        "chat_id": chat_id,
        "menu_button": {
            "type": "web_app",
            "text": texts["open"][:32],
            "web_app": {"url": MINIDRAMA_WEBAPP_URL}
        }
    })


def telegram_language_menu():
    return {
        "inline_keyboard": [
            [
                {"text": "Кыргызча 🇰🇬", "callback_data": "bot:setlang:ky"},
                {"text": "Русский 🇷🇺", "callback_data": "bot:setlang:ru"}
            ],
            [
                {"text": "English 🇬🇧", "callback_data": "bot:setlang:en"},
                {"text": "Français 🇫🇷", "callback_data": "bot:setlang:fr"}
            ],
            [
                {"text": "Español 🇪🇸", "callback_data": "bot:setlang:es"}
            ]
        ]
    }


@app.get("/telegram/webhook-status")
def telegram_webhook_status(owner: dict = Depends(get_owner_user)):
    if not BOT_TOKEN:
        raise HTTPException(status_code=503, detail="Telegram bot token is not configured")
    result = telegram_api("getWebhookInfo", {})
    if not result:
        raise HTTPException(status_code=502, detail="Unable to read Telegram webhook status")
    info = result.get("result") or {}
    return {
        "ok": True,
        "url": info.get("url", ""),
        "has_custom_certificate": bool(info.get("has_custom_certificate")),
        "pending_update_count": int(info.get("pending_update_count") or 0),
        "last_error_date": info.get("last_error_date"),
        "last_error_message": info.get("last_error_message"),
        "max_connections": info.get("max_connections"),
        "allowed_updates": info.get("allowed_updates") or []
    }


@app.post("/telegram/configure-webhook")
def configure_telegram_webhook(owner: dict = Depends(get_owner_user)):
    if not TELEGRAM_WEBHOOK_SECRET:
        raise HTTPException(status_code=503, detail="Telegram webhook secret is not configured")
    if not BOT_TOKEN:
        raise HTTPException(status_code=503, detail="Telegram bot token is not configured")

    webhook_url = "https://minidrama2-1yfr.vercel.app/telegram/webhook"
    result = telegram_api("setWebhook", {
        "url": webhook_url,
        "secret_token": TELEGRAM_WEBHOOK_SECRET,
        "allowed_updates": ["message", "callback_query", "pre_checkout_query"]
    })
    if not result:
        raise HTTPException(status_code=502, detail="Telegram webhook setup failed")

    commands = [
        {"command": "start", "description": "Открыть MiniDrama"},
        {"command": "menu", "description": "Главное меню"},
        {"command": "help", "description": "Помощь"},
        {"command": "language", "description": "Выбрать язык"}
    ]
    commands_result = telegram_api("setMyCommands", {"commands": commands})
    menu_result = telegram_api("setChatMenuButton", {
        "menu_button": {
            "type": "web_app",
            "text": "Открыть MiniDrama",
            "web_app": {"url": MINIDRAMA_WEBAPP_URL}
        }
    })
    return {
        "ok": True,
        "webhook_url": webhook_url,
        "commands_configured": bool(commands_result),
        "menu_button_configured": bool(menu_result),
        "allowed_updates": ["message", "callback_query", "pre_checkout_query"],
        "telegram": result.get("description", "Webhook configured")
    }


@app.post("/telegram/webhook")
def telegram_bot_webhook(
    update: dict,
    x_telegram_bot_api_secret_token: str = Header(default="")
):
    if not TELEGRAM_WEBHOOK_SECRET:
        logger.error("TELEGRAM_WEBHOOK_SECRET is not configured")
        raise HTTPException(status_code=503, detail="Telegram webhook is not configured")

    if not hmac.compare_digest(x_telegram_bot_api_secret_token, TELEGRAM_WEBHOOK_SECRET):
        raise HTTPException(status_code=403, detail="Invalid Telegram webhook secret")

    # Telegram Stars payment callbacks share this webhook with bot commands.
    if "pre_checkout_query" in update:
        query = update["pre_checkout_query"]
        ok = False
        error_message = "This Premium invoice is invalid or has expired."
        try:
            parts = str(query.get("invoice_payload", "")).split(":")
            if len(parts) == 4 and parts[0] == "mdp":
                subscription_id = int(parts[1])
                telegram_user_id = str(query.get("from", {}).get("id", ""))
                plan_code = parts[3]
                db = get_supabase()
                result = (
                    db.table("user_subscriptions")
                    .select("id,telegram_user_id,plan_code,status,total_amount,currency")
                    .eq("id", subscription_id)
                    .limit(1)
                    .execute()
                )
                if result.data:
                    item = result.data[0]
                    ok = (
                        item["telegram_user_id"] == telegram_user_id
                        and item["telegram_user_id"] == parts[2]
                        and item["plan_code"] == plan_code
                        and item["status"] == "pending"
                        and item["currency"] == query.get("currency") == "XTR"
                        and item["total_amount"] == query.get("total_amount")
                    )
        except Exception:
            logger.exception("Telegram pre-checkout validation failed")
            ok = False
        answer = {"pre_checkout_query_id": query["id"], "ok": ok}
        if not ok:
            answer["error_message"] = error_message
        telegram_bot_api("answerPreCheckoutQuery", answer)
        return {"ok": True}

    payment_message = update.get("message") or update.get("edited_message") or {}
    payment = payment_message.get("successful_payment")
    if payment:
        try:
            parts = str(payment.get("invoice_payload", "")).split(":")
            if len(parts) != 4 or parts[0] != "mdp":
                raise ValueError("Unexpected invoice payload")
            subscription_id = int(parts[1])
            telegram_user_id = str(payment_message.get("from", {}).get("id", ""))
            plan_code = parts[3]
            if telegram_user_id != parts[2]:
                raise ValueError("Telegram payer does not match invoice owner")
            if payment.get("currency") != "XTR":
                raise ValueError("Unexpected payment currency")
            db = get_supabase()
            result = db.rpc("confirm_telegram_stars_payment", {
                "p_subscription_id": subscription_id,
                "p_telegram_user_id": telegram_user_id,
                "p_plan_code": plan_code,
                "p_charge_id": payment.get("telegram_payment_charge_id", ""),
                "p_amount": payment.get("total_amount", 0),
                "p_currency": payment.get("currency", ""),
                "p_raw_payload": payment
            }).execute()
            logger.info("Telegram Stars payment processed: %s", result.data)
        except Exception:
            logger.exception("Telegram successful payment processing failed")
            raise HTTPException(status_code=500, detail="Unable to process payment confirmation")

    callback = update.get("callback_query")
    if isinstance(callback, dict):
        callback_id = callback.get("id")
        callback_data = callback.get("data", "")
        callback_message = callback.get("message") or {}
        chat_id = (callback_message.get("chat") or {}).get("id")

        if callback_id:
            telegram_api("answerCallbackQuery", {"callback_query_id": callback_id})

        if chat_id and callback_data.startswith("bot:language"):
            language = callback_data.rsplit(":", 1)[-1]
            if language not in BOT_TEXTS:
                language = "ru"
            send_telegram_message(
                chat_id,
                BOT_TEXTS[language]["choose_language"],
                telegram_language_menu()
            )
        elif chat_id and callback_data.startswith("bot:help"):
            language = callback_data.rsplit(":", 1)[-1]
            if language not in BOT_TEXTS:
                language = "ru"
            send_telegram_message(
                chat_id,
                BOT_TEXTS[language]["help"],
                telegram_main_menu(language)
            )
        elif chat_id and callback_data.startswith("bot:setlang:"):
            language = callback_data.rsplit(":", 1)[-1]
            if language in BOT_TEXTS:
                telegram_set_chat_language(chat_id, language)
                texts = BOT_TEXTS[language]
                send_telegram_message(
                    chat_id,
                    texts["welcome"],
                    telegram_main_menu(language)
                )
        return {"ok": True}

    message = update.get("message") or update.get("edited_message")
    if not isinstance(message, dict):
        return {"ok": True}

    chat = message.get("chat") or {}
    chat_id = chat.get("id")
    if not chat_id:
        return {"ok": True}

    text_value = (message.get("text") or "").strip()
    command = text_value.split(maxsplit=1)[0].split("@", 1)[0].lower() if text_value else ""

    # Group setup helper: lets the owner retrieve the admin group's chat ID.
    if chat.get("type") in ("group", "supergroup"):
        if command == "/groupid":
            send_telegram_message(
                chat_id,
                f"MiniDrama admin group ID: {chat_id}"
            )
        return {"ok": True}

    if chat.get("type") != "private":
        return {"ok": True}

    if command in ("/start", "/menu"):
        language = (message.get("from") or {}).get("language_code", "ru").lower()
        if language not in BOT_TEXTS:
            language = "ru"
        telegram_set_chat_language(chat_id, language)
        texts = BOT_TEXTS[language]
        send_telegram_message(chat_id, texts["welcome"], telegram_main_menu(language))
    elif command in ("/help", "/about"):
        language = (message.get("from") or {}).get("language_code", "ru").lower()
        if language not in BOT_TEXTS:
            language = "ru"
        send_telegram_message(
            chat_id,
            BOT_TEXTS[language]["help"],
            telegram_main_menu(language)
        )
    elif command in ("/language", "/lang"):
        language = (message.get("from") or {}).get("language_code", "ru").lower()
        if language not in BOT_TEXTS:
            language = "ru"
        send_telegram_message(
            chat_id,
            BOT_TEXTS[language]["choose_language"],
            telegram_language_menu()
        )
    else:
        send_telegram_message(
            chat_id,
            "Чтобы открыть меню MiniDrama, отправь /start."
        )

    return {"ok": True}


# COMMENTS
class CommentCreateRequest(BaseModel):
    series_id: str | None = None
    episode_id: int | None = None
    body: str
    parent_id: int | None = None

@app.get("/comments")
def list_comments(
    series_id: str | None = None,
    episode_id: int | None = None,
    limit: int = 50,
    offset: int = 0
):
    if bool(series_id) == bool(episode_id):
        raise HTTPException(status_code=400, detail="Specify either series_id or episode_id")
    limit = max(1, min(limit, 100))
    offset = max(0, offset)
    db = get_supabase()
    try:
        query = db.table("comments").select(
            "id,series_id,episode_id,telegram_user_id,display_name,username,avatar_url,body,parent_id,like_count,created_at"
        ).eq("status", "published")
        query = query.eq("series_id", series_id) if series_id else query.eq("episode_id", episode_id)
        result = query.order("created_at", desc=False).range(offset, offset + limit - 1).execute()
        rows = result.data or []
        author_ids = {str(row.get("telegram_user_id")) for row in rows}
        admin_roles = {}
        if author_ids:
            admins = db.table("admin_users").select("telegram_id,role").in_("telegram_id", list(author_ids)).eq("role", "admin").execute()
            admin_roles = {str(item.get("telegram_id")): "admin" for item in (admins.data or [])}
        for row in rows:
            author_id = str(row.get("telegram_user_id"))
            row["author_role"] = "owner" if OWNER_TELEGRAM_ID and author_id == OWNER_TELEGRAM_ID else admin_roles.get(author_id)
        return {"ok": True, "comments": rows}
    except Exception:
        logger.exception("Comment list failed")
        raise HTTPException(status_code=500, detail="Unable to load comments")

@app.post("/comments")
def create_comment(
    payload: CommentCreateRequest,
    user: dict = Depends(get_telegram_user)
):
    body = (payload.body or "").strip()
    if not body or len(body) > 2000:
        raise HTTPException(status_code=400, detail="Comment must contain 1 to 2000 characters")
    if bool(payload.series_id) == bool(payload.episode_id):
        raise HTTPException(status_code=400, detail="Specify either series_id or episode_id")
    db = get_supabase()
    try:
        if payload.series_id:
            try:
                UUID(payload.series_id)
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid series_id")
            target = db.table("series").select("id").eq("id", payload.series_id).limit(1).execute()
        else:
            target = db.table("episodes").select("id,series_id").eq("id", payload.episode_id).limit(1).execute()
        if not target.data:
            raise HTTPException(status_code=404, detail="Comment target not found")
        if payload.parent_id:
            parent = db.table("comments").select("id,series_id,episode_id,status").eq("id", payload.parent_id).eq("status", "published").limit(1).execute()
            if not parent.data:
                raise HTTPException(status_code=404, detail="Parent comment not found")
            parent_record = parent.data[0]
            if payload.series_id and str(parent_record.get("series_id")) != payload.series_id:
                raise HTTPException(status_code=400, detail="Reply must belong to the same discussion")
            if payload.episode_id and parent_record.get("episode_id") != payload.episode_id:
                raise HTTPException(status_code=400, detail="Reply must belong to the same discussion")
        display_name = " ".join(filter(None, [user.get("first_name"), user.get("last_name")])).strip() or "Telegram user"
        result = db.table("comments").insert({
            "series_id": payload.series_id,
            "episode_id": payload.episode_id,
            "telegram_user_id": str(user["id"]),
            "display_name": display_name[:120],
            "username": (user.get("username") or "")[:64] or None,
            "avatar_url": None,
            "body": body,
            "parent_id": payload.parent_id,
            "status": "published"
        }).execute()
        return {"ok": True, "comment": result.data[0] if result.data else None}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Comment creation failed")
        raise HTTPException(status_code=500, detail="Unable to publish comment")

@app.delete("/comments/{comment_id}")
def delete_comment(
    comment_id: int,
    user: dict = Depends(get_telegram_user)
):
    db = get_supabase()
    try:
        existing = db.table("comments").select("id,telegram_user_id").eq("id", comment_id).limit(1).execute()
        if not existing.data:
            raise HTTPException(status_code=404, detail="Comment not found")
        if str(existing.data[0].get("telegram_user_id")) != str(user["id"]):
            raise HTTPException(status_code=403, detail="You can delete only your own comments")
        db.table("comments").delete().eq("id", comment_id).eq("telegram_user_id", str(user["id"])).execute()
        return {"ok": True}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Comment deletion failed")
        raise HTTPException(status_code=500, detail="Unable to delete comment")

