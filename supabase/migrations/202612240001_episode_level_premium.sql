-- Premium access can be configured for an entire series or for individual episodes.
ALTER TABLE public.episodes
  ADD COLUMN IF NOT EXISTS is_premium boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.episodes.is_premium IS
  'When true, this episode requires an active MiniDrama Premium subscription. Series-level Premium is enforced separately through series.is_premium.';
