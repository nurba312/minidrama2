import os, hmac, hashlib, json, time
from urllib.parse import parse_qsl
from fastapi import FastAPI, Header, HTTPException

app = FastAPI(title="MiniDrama API", version="0.1.0")
BOT_TOKEN = os.getenv("BOT_TOKEN", "")

def validate_telegram_init_data(init_data: str, max_age_seconds: int = 86400):
    if not BOT_TOKEN:
        raise HTTPException(503, "Server is missing BOT_TOKEN")
    values = dict(parse_qsl(init_data, keep_blank_values=True))
    received_hash = values.pop("hash", None)
    if not received_hash:
        raise HTTPException(401, "Missing Telegram signature")
    data_check_string = "\\n".join(f"{k}={v}" for k, v in sorted(values.items()))
    secret_key = hmac.new(b"WebAppData", BOT_TOKEN.encode(), hashlib.sha256).digest()
    calculated = hmac.new(secret_key, data_check_string.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(calculated, received_hash):
        raise HTTPException(401, "Invalid Telegram signature")
    auth_date = int(values.get("auth_date", "0"))
    if time.time() - auth_date > max_age_seconds:
        raise HTTPException(401, "Telegram session expired")
    try:
        user = json.loads(values.get("user", "{}"))
    except json.JSONDecodeError:
        raise HTTPException(401, "Invalid Telegram user data")
    return user

@app.get("/health")
def health():
    return {"ok": True, "service": "minidrama-api"}

@app.get("/me")
def me(authorization: str = Header(default="")):
    if not authorization.startswith("tma "):
        raise HTTPException(401, "Send Authorization: tma <initData>")
    user = validate_telegram_init_data(authorization[4:])
    return {"user": user}

@app.get("/catalog")
def catalog():
    # Replace demo metadata with database-backed, rights-cleared catalog records.
    return {"items": [], "note": "Connect your licensed catalog database."}
