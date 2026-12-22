ALTER TABLE public.partner_watch_sessions
  ADD COLUMN IF NOT EXISTS last_heartbeat_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_playback_position numeric(10,3) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_playing boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS partner_watch_sessions_user_episode_month_idx
  ON public.partner_watch_sessions (telegram_user_id, episode_id, started_at);

CREATE INDEX IF NOT EXISTS partner_watch_sessions_premium_partner_started_idx
  ON public.partner_watch_sessions (partner_id, started_at)
  WHERE is_premium_viewer;

UPDATE public.partner_revenue_rules
SET is_active = false,
    effective_to = now()
WHERE revenue_type = 'premium'
  AND scope = 'platform'
  AND partner_id IS NULL
  AND is_active = true
  AND effective_to IS NULL;

INSERT INTO public.partner_revenue_rules (
  revenue_type, scope, partner_id, share_percent,
  effective_from, is_active, created_by
)
SELECT 'premium', 'platform', NULL, 40, now(), true, NULL
WHERE NOT EXISTS (
  SELECT 1
  FROM public.partner_revenue_rules
  WHERE revenue_type = 'premium'
    AND scope = 'platform'
    AND partner_id IS NULL
    AND is_active = true
    AND effective_to IS NULL
);
