# MiniDrama Telegram Stars setup

The application code now supports Telegram Stars invoices and payment confirmation. It is not live until the backend is deployed and the environment variables and Telegram webhook are configured.

## Backend environment variables

Keep all values server-side. Never put the bot token or webhook secret in the frontend.

- `BOT_TOKEN`: Telegram bot token.
- `TELEGRAM_WEBHOOK_SECRET`: random secret string used to validate Telegram webhook requests.
- `PREMIUM_PRICE_1M_STARS`: price in Telegram Stars for one month.
- `PREMIUM_PRICE_3M_STARS`: price in Telegram Stars for three months.
- `PREMIUM_PRICE_12M_STARS`: price in Telegram Stars for twelve months.
- `SUPABASE_URL`: existing Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: existing server-only Supabase service role key.
- `OWNER_TELEGRAM_ID`: existing owner Telegram ID.

Prices must be positive whole numbers. Currency is fixed to Telegram Stars `XTR`.

## Telegram webhook

After deploying the backend, configure the bot webhook to:

`https://YOUR-BACKEND-DOMAIN/telegram/webhook`

Set the Telegram webhook secret token to the exact value configured in `TELEGRAM_WEBHOOK_SECRET`. Use Telegram's official `setWebhook` Bot API method. Do not commit the bot token or secret to this repository.

The webhook handles `pre_checkout_query` and `successful_payment`. Premium is activated only after the successful payment update is received and verified against the pending subscription row.

## Database

The Supabase migration creates the subscription and payment tables and the `confirm_telegram_stars_payment` database function. The backend calls this function using the service-role client.

## Before production launch

1. Choose and configure the three Stars prices.
2. Deploy the backend.
3. Configure the Telegram webhook and verify Telegram reports it as active.
4. Test a real Stars payment in Telegram.
5. Verify the subscription activates once, appears in the admin panel, and expires as expected.
6. Confirm the Telegram bot and Mini App use the same bot token.

Do not treat the payment feature as production-ready until the live webhook and a real test payment have been verified.
