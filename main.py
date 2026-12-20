
import os
import hmac
import hashlib
import json
import time
import logging
import calendar
import urllib.request
import urllib.error
from datetime import datetime, timedelta, timezone

from uuid import UUID
from urllib.parse import parse_qsl

from fastapi import (
    FastAPI,
    Header,
    HTTPException,
    Depends,
    Request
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
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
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

# REGIONAL PRICING AND USER COUNTRY
DEFAULT_REGION_CODE = "default"

def get_user_region(db, user_id: str, request: Request | None = None):
    profile = (
        db.table("user_region_profiles")
        .select("country_code,region_code,country_source")
        .eq("telegram_user_id", user_id)
        .limit(1)
        .execute()
    )
    row = profile.data[0] if profile.data else None
    if row and row.get("region_code"):
        return row

    # Edge platforms may attach a country code derived from the request IP.
    # It is only a suggestion; the user can explicitly choose another country.
    suggested_country = None
    if request is not None:
        for header_name in ("x-vercel-ip-country", "cf-ipcountry", "x-country-code"):
            candidate = (request.headers.get(header_name) or "").strip().upper()
            if len(candidate) == 2 and candidate.isalpha() and candidate != "XX":
                suggested_country = candidate
                break

    region_code = DEFAULT_REGION_CODE
    if suggested_country:
        mapped = (
            db.table("region_country_map")
            .select("region_code")
            .eq("country_code", suggested_country)
            .limit(1)
            .execute()
        )
        if mapped.data:
            region_code = mapped.data[0]["region_code"]

    if suggested_country:
        suggested_row = {
            "telegram_user_id": user_id,
            "country_code": suggested_country,
            "region_code": region_code,
            "country_source": "suggested",
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        db.table("user_region_profiles").upsert(suggested_row, on_conflict="telegram_user_id").execute()
        return suggested_row

    return {
        "country_code": None,
        "region_code": DEFAULT_REGION_CODE,
        "country_source": "suggested"
    }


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
def update_user_region(payload: UserCountryUpdate, user: dict = Depends(get_telegram_user)):
    country_code = payload.country_code.strip().upper()
    if len(country_code) != 2 or not country_code.isalpha():
        raise HTTPException(status_code=422, detail="Use a two-letter ISO country code")
    db = get_supabase()
    try:
        mapping = (
            db.table("region_country_map")
            .select("region_code")
            .eq("country_code", country_code)
            .limit(1)
            .execute()
        )
        region_code = mapping.data[0]["region_code"] if mapping.data else DEFAULT_REGION_CODE
        row = {
            "telegram_user_id": str(user["id"]),
            "country_code": country_code,
            "region_code": region_code,
            "country_source": "user_selected",
            "country_updated_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        db.table("user_region_profiles").upsert(row, on_conflict="telegram_user_id").execute()
        return {"ok": True, "country_code": country_code, "region_code": region_code}
    except Exception:
        logger.exception("User region update failed")
        raise HTTPException(status_code=500, detail="Unable to update user region")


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


@app.post("/telegram/webhook")
async def telegram_webhook(request: Request):
    if not TELEGRAM_WEBHOOK_SECRET:
        raise HTTPException(status_code=503, detail="Telegram webhook secret is not configured")
    received_secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "")
    if not hmac.compare_digest(received_secret, TELEGRAM_WEBHOOK_SECRET):
        raise HTTPException(status_code=403, detail="Invalid webhook secret")

    try:
        update = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid Telegram update")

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

    message = update.get("message") or update.get("edited_message") or {}
    payment = message.get("successful_payment")
    if payment:
        try:
            parts = str(payment.get("invoice_payload", "")).split(":")
            if len(parts) != 4 or parts[0] != "mdp":
                raise ValueError("Unexpected invoice payload")
            subscription_id = int(parts[1])
            telegram_user_id = str(message.get("from", {}).get("id", ""))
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

    return {"ok": True}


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


class PremiumPricesUpdate(BaseModel):
    month_1: int
    month_3: int
    year_1: int

class PremiumGrantRequest(BaseModel):
    telegram_user_id: str
    plan_code: str

class PremiumRevokeRequest(BaseModel):
    subscription_id: int


@app.post("/admin/premium/revoke")
def admin_revoke_premium(
    payload: PremiumRevokeRequest,
    admin: dict = Depends(get_admin_user)
):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    db = get_supabase()
    now = datetime.now(timezone.utc)
    try:
        found = (
            db.table("user_subscriptions")
            .select("id,telegram_user_id,status,expires_at")
            .eq("id", payload.subscription_id)
            .limit(1)
            .execute()
        )
        subscription = found.data[0] if found.data else None
        if not subscription:
            raise HTTPException(status_code=404, detail="Subscription not found")
        if subscription["status"] != "active":
            raise HTTPException(status_code=409, detail="Only active subscriptions can be revoked")
        db.table("user_subscriptions").update({
            "status": "revoked",
            "updated_at": now.isoformat()
        }).eq("id", payload.subscription_id).execute()
        return {
            "ok": True,
            "subscription_id": payload.subscription_id,
            "telegram_user_id": subscription["telegram_user_id"],
            "status": "revoked"
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Premium revoke failed")
        raise HTTPException(status_code=500, detail="Unable to revoke Premium")




def add_calendar_months(value: datetime, months: int) -> datetime:
    month_index = value.month - 1 + months
    year = value.year + month_index // 12
    month = month_index % 12 + 1
    day = min(value.day, calendar.monthrange(year, month)[1])
    return value.replace(year=year, month=month, day=day)


@app.post("/admin/premium/grant")
def admin_grant_premium(
    payload: PremiumGrantRequest,
    admin: dict = Depends(get_admin_user)
):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    user_id = payload.telegram_user_id.strip()
    if not user_id.isdigit() or len(user_id) > 20:
        raise HTTPException(status_code=422, detail="Enter a valid Telegram user ID")
    if payload.plan_code not in PREMIUM_PLAN_CODES:
        raise HTTPException(status_code=422, detail="Unsupported Premium plan")

    db = get_supabase()
    now = datetime.now(timezone.utc)
    try:
        existing = (
            db.table("user_subscriptions")
            .select("id,expires_at,status")
            .eq("telegram_user_id", user_id)
            .eq("status", "active")
            .gt("expires_at", now.isoformat())
            .order("expires_at", desc=True)
            .limit(1)
            .execute()
        )
        current = existing.data[0] if existing.data else None
        base = datetime.fromisoformat(current["expires_at"].replace("Z", "+00:00")) if current else now
        months = {"month_1": 1, "month_3": 3, "year_1": 12}[payload.plan_code]
        expires_at = add_calendar_months(base, months)
        if current:
            db.table("user_subscriptions").update({
                "plan_code": payload.plan_code,
                "expires_at": expires_at.isoformat(),
                "granted_by": str(admin["id"]),
                "updated_at": now.isoformat()
            }).eq("id", current["id"]).execute()
            subscription_id = current["id"]
            action = "extended"
        else:
            created = db.table("user_subscriptions").insert({
                "telegram_user_id": user_id,
                "plan_code": payload.plan_code,
                "status": "active",
                "started_at": now.isoformat(),
                "expires_at": expires_at.isoformat(),
                "payment_provider": "manual_admin",
                "total_amount": 0,
                "currency": "XTR",
                "granted_by": str(admin["id"])
            }).execute()
            if not created.data:
                raise RuntimeError("Premium subscription was not created")
            subscription_id = created.data[0]["id"]
            action = "granted"
        return {
            "ok": True,
            "action": action,
            "telegram_user_id": user_id,
            "subscription_id": subscription_id,
            "expires_at": expires_at.isoformat()
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Manual Premium grant failed")
        raise HTTPException(status_code=500, detail="Unable to grant Premium")


@app.get("/admin/premium/prices")
def admin_get_premium_prices(admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    db = get_supabase()
    try:
        result = (
            db.table("premium_plan_prices")
            .select("plan_code,amount_stars,updated_at,updated_by")
            .execute()
        )
        prices = {item["plan_code"]: item for item in (result.data or [])}
        return {
            "ok": True,
            "prices": {
                code: int(prices.get(code, {}).get("amount_stars") or 0)
                for code in PREMIUM_PLAN_CODES
            },
            "updated_at": max(
                (item.get("updated_at") for item in prices.values() if item.get("updated_at")),
                default=None
            )
        }
    except Exception:
        logger.exception("Premium prices lookup failed")
        raise HTTPException(status_code=500, detail="Unable to load Premium prices")


@app.put("/admin/premium/prices")
def admin_update_premium_prices(
    payload: PremiumPricesUpdate,
    admin: dict = Depends(get_admin_user)
):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")
    values = payload.dict()
    if any(value < 0 or value > 100000000 for value in values.values()):
        raise HTTPException(status_code=422, detail="Premium prices are outside the allowed range")
    db = get_supabase()
    try:
        rows = [
            {
                "plan_code": code,
                "amount_stars": values[code],
                "updated_at": datetime.now(timezone.utc).isoformat(),
                "updated_by": admin["id"]
            }
            for code in PREMIUM_PLAN_CODES
        ]
        db.table("premium_plan_prices").upsert(rows, on_conflict="plan_code").execute()
        return {"ok": True, "prices": values}
    except Exception:
        logger.exception("Premium prices update failed")
        raise HTTPException(status_code=500, detail="Unable to save Premium prices")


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

class AdSettingsUpdate(BaseModel):
    enabled: bool
    frequency_episodes: int
    daily_limit_per_user: int = 100


class AdCreativeCreate(BaseModel):
    title: str
    video_url: str
    click_url: str | None = None
    priority: int = 0
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    target_region_codes: list[str] = []
    target_country_codes: list[str] = []


class AdCreativeStatusUpdate(BaseModel):
    status: str


def require_ad_owner(admin: dict):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")


@app.put("/admin/ads/settings")
def admin_update_ad_settings(
    payload: AdSettingsUpdate,
    admin: dict = Depends(get_admin_user)
):
    require_ad_owner(admin)
    if payload.frequency_episodes < 1 or payload.frequency_episodes > 20:
        raise HTTPException(status_code=422, detail="Ad frequency must be between 1 and 20 episodes")
    if payload.daily_limit_per_user < 1 or payload.daily_limit_per_user > 100:
        raise HTTPException(status_code=422, detail="Daily ad limit must be between 1 and 100")
    db = get_supabase()
    try:
        result = db.table("ad_settings").upsert({
            "id": 1,
            "enabled": payload.enabled,
            "placement": "between_episodes",
            "frequency_episodes": payload.frequency_episodes,
            "daily_limit_per_user": payload.daily_limit_per_user,
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "updated_by": str(admin["id"])
        }, on_conflict="id").execute()
        return {"ok": True, "settings": result.data[0] if result.data else payload.dict()}
    except Exception:
        logger.exception("Ad settings update failed")
        raise HTTPException(status_code=500, detail="Unable to save ad settings")


@app.post("/admin/ads/creatives")
def admin_create_ad_creative(
    payload: AdCreativeCreate,
    admin: dict = Depends(get_admin_user)
):
    require_ad_owner(admin)
    title = payload.title.strip()
    video_url = payload.video_url.strip()
    if not title or len(title) > 160:
        raise HTTPException(status_code=422, detail="Ad title must be between 1 and 160 characters")
    if not video_url.startswith(("https://", "http://")):
        raise HTTPException(status_code=422, detail="Ad video URL must be an HTTP(S) URL")
    click_url = payload.click_url.strip() if payload.click_url else None
    if click_url and not click_url.startswith(("https://", "http://")):
        raise HTTPException(status_code=422, detail="Click URL must be an HTTP(S) URL")
    if payload.starts_at and payload.ends_at and payload.ends_at <= payload.starts_at:
        raise HTTPException(status_code=422, detail="Ad end date must be after its start date")
    if payload.priority < 0 or payload.priority > 100000:
        raise HTTPException(status_code=422, detail="Priority is outside the allowed range")
    db = get_supabase()
    try:
        result = db.table("ad_creatives").insert({
            "title": title,
            "video_url": video_url,
            "click_url": click_url,
            "status": "draft",
            "priority": payload.priority,
            "target_region_codes": sorted(set(code.strip() for code in payload.target_region_codes if code.strip())),
            "target_country_codes": sorted(set(code.strip().upper() for code in payload.target_country_codes if code.strip())),
            "starts_at": payload.starts_at.isoformat() if payload.starts_at else None,
            "ends_at": payload.ends_at.isoformat() if payload.ends_at else None,
            "created_by": str(admin["id"])
        }).execute()
        return {"ok": True, "creative": result.data[0] if result.data else None}
    except Exception:
        logger.exception("Ad creative creation failed")
        raise HTTPException(status_code=500, detail="Unable to create ad creative")


@app.patch("/admin/ads/creatives/{creative_id}")
def admin_update_ad_creative_status(
    creative_id: int,
    payload: AdCreativeStatusUpdate,
    admin: dict = Depends(get_admin_user)
):
    require_ad_owner(admin)
    if payload.status not in ("draft", "active", "paused"):
        raise HTTPException(status_code=422, detail="Unsupported ad status")
    db = get_supabase()
    try:
        result = db.table("ad_creatives").update({
            "status": payload.status,
            "updated_at": datetime.now(timezone.utc).isoformat()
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
def admin_delete_ad_creative(
    creative_id: int,
    admin: dict = Depends(get_admin_user)
):
    require_ad_owner(admin)
    db = get_supabase()
    try:
        result = db.table("ad_creatives").delete().eq("id", creative_id).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Ad creative not found")
        return {"ok": True, "deleted_id": creative_id}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Ad creative deletion failed")
        raise HTTPException(status_code=500, detail="Unable to delete ad creative")


@app.get("/admin/ads/settings")
def admin_get_ad_settings(admin: dict = Depends(get_admin_user)):
    if admin["role"] != "owner":
        raise HTTPException(status_code=403, detail="Owner access required")

    db = get_supabase()
    try:
        result = (
            db.table("ad_settings")
            .select("id,enabled,placement,frequency_episodes,daily_limit_per_user,updated_at,updated_by")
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
            .select("id,title,video_url,click_url,status,priority,target_region_codes,target_country_codes,starts_at,ends_at,created_at,updated_at,created_by")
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
        impressions = result.data or []
        ad_ids = list({int(item["ad_id"]) for item in impressions if item.get("ad_id") is not None})
        user_ids = list({str(item["telegram_user_id"]) for item in impressions if item.get("telegram_user_id")})
        creatives = {}
        regions = {}

        if ad_ids:
            creative_result = (
                db.table("ad_creatives")
                .select("id,title")
                .in_("id", ad_ids)
                .execute()
            )
            creatives = {int(item["id"]): item.get("title") or f"Кампания #{item['id']}" for item in (creative_result.data or [])}

        if user_ids:
            region_result = (
                db.table("user_region_profiles")
                .select("telegram_user_id,country_code,region_code")
                .in_("telegram_user_id", user_ids)
                .execute()
            )
            regions = {str(item["telegram_user_id"]): item for item in (region_result.data or [])}

        rate_result = (
            db.table("regional_ad_rates")
            .select("region_code,pricing_model,rate_per_1000_impressions,fixed_campaign_rate,currency")
            .execute()
        )
        rates = {str(item["region_code"]): item for item in (rate_result.data or [])}
        country_rate_result = db.table("country_ad_rates").select("country_code,pricing_model,rate_per_1000_impressions,fixed_campaign_rate,currency").execute()
        country_rates = {str(item["country_code"]).upper(): item for item in (country_rate_result.data or [])}

        by_campaign = {}
        by_country = {}
        by_day = {}
        revenue_by_currency = {}
        fixed_rate_campaigns = set()
        unique_users = set()
        for item in impressions:
            ad_id = int(item["ad_id"]) if item.get("ad_id") is not None else 0
            campaign_name = creatives.get(ad_id, f"Кампания #{ad_id}")
            by_campaign[campaign_name] = by_campaign.get(campaign_name, 0) + 1

            user_id = str(item.get("telegram_user_id") or "")
            if user_id:
                unique_users.add(user_id)
            profile = regions.get(user_id, {})
            country = (profile.get("country_code") or "Не определена").upper()
            by_country[country] = by_country.get(country, 0) + 1

            region_code = profile.get("region_code") or "default"
            rate = country_rates.get(country) if country != "Не определена" else None
            rate = rate or rates.get(region_code) or rates.get("default")
            if rate:
                currency = str(rate.get("currency") or "USD").upper()
                if rate.get("pricing_model") == "cpm":
                    cpm = float(rate.get("rate_per_1000_impressions") or 0)
                    revenue_by_currency[currency] = revenue_by_currency.get(currency, 0.0) + (cpm / 1000.0)
                elif rate.get("pricing_model") == "fixed_campaign":
                    fixed_rate_campaigns.add((ad_id, currency, float(rate.get("fixed_campaign_rate") or 0)))

            shown_at = item.get("shown_at") or ""
            day = shown_at[:10] if len(shown_at) >= 10 else "Неизвестно"
            by_day[day] = by_day.get(day, 0) + 1

        summary = {
            "sample_size": len(impressions),
            "unique_users": len(unique_users),
            "by_campaign": [{"name": name, "impressions": count} for name, count in sorted(by_campaign.items(), key=lambda entry: -entry[1])],
            "by_country": [{"country_code": code, "impressions": count} for code, count in sorted(by_country.items(), key=lambda entry: -entry[1])],
            "by_day": [{"date": day, "impressions": count} for day, count in sorted(by_day.items())],
            "estimated_cpm_revenue": [
                {"currency": currency, "amount": round(amount, 4)}
                for currency, amount in sorted(revenue_by_currency.items())
            ],
            "fixed_campaign_rates_reference": [
                {"campaign_id": campaign_id, "currency": currency, "rate": amount}
                for campaign_id, currency, amount in sorted(fixed_rate_campaigns)
            ],
            "revenue_note": "CPM revenue is an estimate based on configured regional rates and recorded ad deliveries. Fixed campaign rates are reference prices and are not counted as earned revenue."
        }
        return {"ok": True, "impressions": impressions, "summary": summary}
    except Exception:
        logger.exception("Ad analytics lookup failed")
        raise HTTPException(status_code=500, detail="Unable to load ad analytics")


# PUBLIC AD DELIVERY (SERVER-SIDE, NOT YET CONNECTED TO THE PLAYER)

class AdRequest(BaseModel):
    series_id: UUID
    episode_number: int


@app.post("/ads/next")
def get_next_ad(
    payload: AdRequest,
    request: Request,
    user: dict = Depends(get_telegram_user)
):
    """
    Select and log one eligible ad at an episode boundary.
    The frontend/player must call this endpoint explicitly; this route does
    not alter playback by itself.
    """
    if payload.episode_number < 1:
        raise HTTPException(status_code=422, detail="Invalid episode number")

    db = get_supabase()
    user_id = str(user["id"])
    now_dt = datetime.now(timezone.utc)
    now_iso = now_dt.isoformat()

    try:
        # Premium entitlement is always checked on the server.
        premium_result = (
            db.table("user_subscriptions")
            .select("id")
            .eq("telegram_user_id", user_id)
            .eq("status", "active")
            .gt("expires_at", now_iso)
            .limit(1)
            .execute()
        )
        if premium_result.data:
            return {"ok": True, "ad": None, "reason": "premium"}

        settings_result = (
            db.table("ad_settings")
            .select("enabled,frequency_episodes,daily_limit_per_user")
            .eq("id", 1)
            .limit(1)
            .execute()
        )
        settings = settings_result.data[0] if settings_result.data else None
        if not settings or not settings.get("enabled"):
            return {"ok": True, "ad": None, "reason": "ads_disabled"}

        region = get_user_region(db, user_id, request)
        region_code = region.get("region_code") or DEFAULT_REGION_CODE
        country_code = (region.get("country_code") or "").upper()

        creatives_result = (
            db.table("ad_creatives")
            .select("id,title,video_url,click_url,priority,target_region_codes,target_country_codes,starts_at,ends_at,created_at")
            .eq("status", "active")
            .order("priority", desc=True)
            .limit(300)
            .execute()
        )

        eligible = []
        for creative in (creatives_result.data or []):
            starts_at = creative.get("starts_at")
            ends_at = creative.get("ends_at")
            if starts_at and datetime.fromisoformat(starts_at.replace("Z", "+00:00")) > now_dt:
                continue
            if ends_at and datetime.fromisoformat(ends_at.replace("Z", "+00:00")) <= now_dt:
                continue

            target_regions = set(creative.get("target_region_codes") or [])
            target_countries = {
                str(code).upper()
                for code in (creative.get("target_country_codes") or [])
            }
            if target_regions and region_code not in target_regions:
                continue
            if target_countries and country_code not in target_countries:
                continue
            eligible.append(creative)

        if not eligible:
            return {"ok": True, "ad": None, "reason": "no_matching_campaign"}

        # Rotate equally among creatives with the same priority by favoring
        # the least-shown campaign in the recent impression sample.
        recent_result = (
            db.table("ad_impressions")
            .select("ad_id")
            .order("shown_at", desc=True)
            .limit(1000)
            .execute()
        )
        impression_counts = {}
        for item in (recent_result.data or []):
            ad_id = item.get("ad_id")
            if ad_id is not None:
                impression_counts[int(ad_id)] = impression_counts.get(int(ad_id), 0) + 1

        eligible.sort(key=lambda item: (
            -int(item.get("priority") or 0),
            impression_counts.get(int(item["id"]), 0),
            str(item.get("created_at") or "")
        ))
        selected = eligible[0]

        recorded = db.rpc("record_ad_impression_once", {
            "p_ad_id": selected["id"],
            "p_telegram_user_id": user_id,
            "p_series_id": str(payload.series_id),
            "p_episode_number": payload.episode_number,
            "p_frequency_episodes": max(1, int(settings.get("frequency_episodes") or 1)),
            "p_daily_limit": max(1, int(settings.get("daily_limit_per_user") or 100)),
            "p_shown_at": now_iso
        }).execute()

        record_status = recorded.data
        if record_status == "already_shown":
            return {"ok": True, "ad": None, "reason": "already_shown"}
        if record_status == "daily_cap":
            return {"ok": True, "ad": None, "reason": "daily_cap"}
        if record_status == "frequency_cap":
            return {
                "ok": True,
                "ad": None,
                "reason": "frequency_cap",
                "episodes_until_ad": max(0, int(settings.get("frequency_episodes") or 1) - 1)
            }
        if record_status != "recorded":
            raise RuntimeError("Unexpected ad impression reservation result")

        return {
            "ok": True,
            "ad": {
                "id": selected["id"],
                "title": selected["title"],
                "video_url": selected["video_url"],
                "click_url": selected.get("click_url")
            },
            "placement": "between_episodes",
            "region_code": region_code
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Public ad selection failed")
        raise HTTPException(status_code=500, detail="Unable to load an advertisement")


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
