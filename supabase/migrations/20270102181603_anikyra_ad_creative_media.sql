alter table public.ad_creatives
  add column poster_url text,
  alter column video_url drop not null;
alter table public.ad_creatives
  add constraint ad_creatives_media_required
  check (coalesce(length(btrim(video_url)),0) > 0 or coalesce(length(btrim(poster_url)),0) > 0);
