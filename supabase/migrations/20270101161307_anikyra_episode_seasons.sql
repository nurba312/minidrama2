-- Add seasons without modifying existing episode_number or IDs used by watch history.
ALTER TABLE public.episodes
  ADD COLUMN season_number integer NOT NULL DEFAULT 1,
  ADD COLUMN season_episode_number integer,
  ADD CONSTRAINT episodes_season_number_valid CHECK (season_number BETWEEN 1 AND 10000),
  ADD CONSTRAINT episodes_season_episode_number_valid CHECK (season_episode_number IS NULL OR season_episode_number BETWEEN 1 AND 10000);
CREATE UNIQUE INDEX episodes_series_global_number_uidx ON public.episodes (series_id, episode_number) WHERE episode_number IS NOT NULL;
CREATE UNIQUE INDEX episodes_series_season_local_number_uidx ON public.episodes (series_id, season_number, (COALESCE(season_episode_number, episode_number))) WHERE COALESCE(season_episode_number, episode_number) IS NOT NULL;
COMMENT ON COLUMN public.episodes.season_number IS 'Display season number; legacy episodes belong to season 1.';
COMMENT ON COLUMN public.episodes.season_episode_number IS 'Episode number within season; null uses the unchanged historical episode_number.';
NOTIFY pgrst, 'reload schema';