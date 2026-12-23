-- Premium access is configured per episode, not per entire series.
ALTER TABLE public.episodes
  ADD COLUMN IF NOT EXISTS is_premium boolean NOT NULL DEFAULT false;

-- Preserve the existing behavior of series that were already marked Premium.
UPDATE public.episodes AS episode
SET is_premium = true
FROM public.series AS series
WHERE series.id = episode.series_id
  AND COALESCE(series.is_premium, false) = true
  AND episode.is_premium = false;

COMMENT ON COLUMN public.episodes.is_premium IS
  'When true, this episode requires an active MiniDrama Premium subscription.';
