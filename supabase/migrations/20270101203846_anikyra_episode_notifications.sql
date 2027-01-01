-- ANIKYRA: opt-in notifications for newly created, playable episodes.
-- Do not backfill existing episodes or automatically subscribe existing viewers.
create table public.episode_notification_preferences (
  user_id text primary key check (user_id ~ '^[1-9][0-9]{0,19}$'),
  enabled boolean not null default false,
  language text not null default 'ru' check (language in ('ru','ky','en','fr','es')),
  enabled_since timestamptz,
  updated_at timestamptz not null default now(),
  check (enabled = (enabled_since is not null))
);
create table public.episode_notification_outbox (
  episode_id bigint not null references public.episodes(id) on delete cascade,
  user_id text not null references public.episode_notification_preferences(user_id) on delete cascade,
  series_id uuid not null references public.series(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','sending','sent','failed','cancelled')),
  created_at timestamptz not null default now(),
  next_attempt_at timestamptz not null default now(),
  attempt_count integer not null default 0 check (attempt_count between 0 and 3),
  claimed_at timestamptz,
  claim_token uuid,
  finished_at timestamptz,
  last_error text,
  primary key (episode_id,user_id)
);
alter table public.episode_notification_preferences enable row level security;
alter table public.episode_notification_outbox enable row level security;
revoke all on public.episode_notification_preferences, public.episode_notification_outbox from public,anon,authenticated;
grant select,insert,update,delete on public.episode_notification_preferences, public.episode_notification_outbox to service_role;
create index episode_notification_outbox_pending_idx on public.episode_notification_outbox (next_attempt_at,created_at) where status='pending';
create index episode_notification_outbox_sending_idx on public.episode_notification_outbox (claimed_at) where status='sending';
create index episode_notification_outbox_user_idx on public.episode_notification_outbox (user_id,status);
create index if not exists favorites_series_notification_idx on public.favorites(series_id,user_id,created_at);

create or replace function public.set_episode_notifications(p_user_id text,p_enabled boolean,p_language text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  insert into public.episode_notification_preferences as pref (user_id,enabled,language,enabled_since,updated_at)
  values (p_user_id,p_enabled,p_language,case when p_enabled then now() else null end,now())
  on conflict (user_id) do update set enabled=excluded.enabled,language=excluded.language,
    enabled_since=case when not excluded.enabled then null when pref.enabled then pref.enabled_since else now() end,
    updated_at=now();
  if not p_enabled then
    update public.episode_notification_outbox set status='cancelled',finished_at=now(),last_error='opt_out'
      where user_id=p_user_id and status='pending';
  end if;
  return p_enabled;
end; $$;

create or replace function public.queue_episode_notifications()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if nullif(btrim(coalesce(new.video_url,'')),'') is null then return new; end if;
  insert into public.episode_notification_outbox (episode_id,user_id,series_id)
    select distinct new.id,f.user_id,new.series_id
    from public.favorites f join public.episode_notification_preferences pref on pref.user_id=f.user_id
    where f.series_id=new.series_id and pref.enabled and pref.enabled_since<=now()
    on conflict (episode_id,user_id) do nothing;
  return new;
end; $$;
create trigger anikyra_queue_episode_notifications after insert on public.episodes
for each row execute function public.queue_episode_notifications();

-- Atomic claim; expired sends are not repeated because a lost response may mean
-- Telegram accepted the message. Retry only explicit rate-limit rejections.
create or replace function public.claim_episode_notifications(p_limit integer default 10)
returns table (episode_id bigint,user_id text,series_id uuid,series_title text,season_number integer,
  season_episode_number integer,language text,attempt_count integer,claim_token uuid)
language plpgsql security invoker set search_path='' as $$
begin
  update public.episode_notification_outbox o set status='failed',finished_at=now(),last_error='delivery_unknown'
    where o.status='sending' and o.claimed_at<now()-interval '5 minutes';
  update public.episode_notification_outbox o set status='cancelled',finished_at=now(),last_error='not_subscribed'
    where o.status='pending' and not exists (
      select 1 from public.episode_notification_preferences p
      join public.favorites f on f.user_id=p.user_id and f.series_id=o.series_id
      where p.user_id=o.user_id and p.enabled and p.enabled_since<=o.created_at and f.created_at<=o.created_at
    );
  return query with picked as (
    select o.episode_id,o.user_id from public.episode_notification_outbox o
    where o.status='pending' and o.next_attempt_at<=now() and o.attempt_count<3
    order by o.created_at,o.episode_id,o.user_id
    limit greatest(1,least(coalesce(p_limit,10),20))
    for update skip locked
  ), claimed as (
    update public.episode_notification_outbox o set status='sending',claimed_at=now(),
      claim_token=gen_random_uuid(),attempt_count=o.attempt_count+1
    from picked k where o.episode_id=k.episode_id and o.user_id=k.user_id
    returning o.*
  )
  select c.episode_id,c.user_id,c.series_id,left(s.title,200),e.season_number,
    coalesce(e.season_episode_number,e.episode_number,1),p.language,c.attempt_count,c.claim_token
  from claimed c join public.episodes e on e.id=c.episode_id
    join public.series s on s.id=c.series_id
    join public.episode_notification_preferences p on p.user_id=c.user_id;
end; $$;

create or replace function public.episode_notification_allowed(p_episode_id bigint,p_user_id text,p_claim_token uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select exists (
    select 1 from public.episode_notification_outbox o
    join public.episode_notification_preferences p on p.user_id=o.user_id
    join public.episodes e on e.id=o.episode_id and e.series_id=o.series_id
    where o.episode_id=p_episode_id and o.user_id=p_user_id and o.claim_token=p_claim_token and o.status='sending'
      and p.enabled and p.enabled_since<=o.created_at and nullif(btrim(coalesce(e.video_url,'')),'') is not null
      and exists(select 1 from public.favorites f where f.user_id=o.user_id and f.series_id=o.series_id and f.created_at<=o.created_at)
  );
$$;
revoke all on function public.set_episode_notifications(text,boolean,text),
 public.queue_episode_notifications(),public.claim_episode_notifications(integer),public.episode_notification_allowed(bigint,text,uuid)
 from public,anon,authenticated;
grant execute on function public.set_episode_notifications(text,boolean,text),
 public.queue_episode_notifications(),public.claim_episode_notifications(integer),public.episode_notification_allowed(bigint,text,uuid)
 to service_role;
