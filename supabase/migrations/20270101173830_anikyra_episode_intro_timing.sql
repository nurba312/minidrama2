-- Optional episode opening timecodes, in whole seconds. Existing rows remain unconfigured.
ALTER TABLE public.episodes
  ADD COLUMN intro_start_seconds integer,
  ADD COLUMN intro_end_seconds integer,
  ADD CONSTRAINT episodes_intro_timing_valid CHECK (
    (intro_start_seconds IS NULL AND intro_end_seconds IS NULL)
    OR (
      intro_start_seconds IS NOT NULL AND intro_end_seconds IS NOT NULL
      AND intro_start_seconds >= 0 AND intro_start_seconds < intro_end_seconds
      AND intro_end_seconds < 86400
      AND (duration_seconds IS NULL OR duration_seconds <= 0 OR intro_end_seconds < duration_seconds)
    )
  );
COMMENT ON COLUMN public.episodes.intro_start_seconds IS 'Optional start of the opening in seconds; both timing values are null if no opening is configured.';
COMMENT ON COLUMN public.episodes.intro_end_seconds IS 'Optional end of the opening in seconds, strictly after its start and before the known video duration.';
NOTIFY pgrst, 'reload schema';
