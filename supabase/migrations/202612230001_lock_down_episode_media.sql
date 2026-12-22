-- Episode media URLs must only be read through the authenticated backend playback endpoint.
-- Keep public series metadata readable; remove anonymous table-level access to raw episode URLs.
DROP POLICY IF EXISTS "Enable read access for all users" ON public.episodes;
DROP POLICY IF EXISTS "Public can read episode audio tracks" ON public.episode_audio_tracks;

-- RLS remains enabled. Backend service-role operations continue to work.
