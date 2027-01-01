-- Run only after deploying the notification worker and provisioning
-- ANIKYRA_NOTIFICATION_WORKER_SECRET in Vercel and the matching value
-- in Supabase Vault under anikyra_notification_worker_secret.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.schedule(
  'anikyra-episode-notifications',
  '* * * * *',
  $job$
  select net.http_post(
    url:='https://minidrama2-1yfr.vercel.app/internal/notifications/dispatch',
    headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||s.decrypted_secret),
    body:='{}'::jsonb,
    timeout_milliseconds:=55000
  )
  from vault.decrypted_secrets s
  where s.name='anikyra_notification_worker_secret'
    and exists(
      select 1 from public.episode_notification_outbox o
      where (o.status='pending' and o.next_attempt_at<=now())
         or (o.status='sending' and o.claimed_at<now()-interval '5 minutes')
    );
  $job$
);
