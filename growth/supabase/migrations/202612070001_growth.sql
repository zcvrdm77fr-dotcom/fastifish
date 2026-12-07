begin;
create table public.water_alerts (
  id uuid primary key default gen_random_uuid(),
  owner_hash text not null check(length(owner_hash)=64),
  water text not null check(length(water) between 1 and 100),
  species text not null check(length(species) between 1 and 20),
  schedule text not null default 'weekends' check(schedule in ('weekends','saturday','sunday')),
  subscription jsonb not null check(jsonb_typeof(subscription)='object'),
  created_at timestamptz not null default now(),
  unique(owner_hash,water,species,schedule)
);
create table public.alert_jobs (
  alert_id uuid references public.water_alerts on delete cascade,
  weekend date not null,
  status text not null default 'pending' check(status in ('pending','sent','quiet')),
  lease uuid, retry_at timestamptz not null default now(),
  primary key (weekend,alert_id)
);
create index alert_jobs_pending on public.alert_jobs(weekend,retry_at) where status='pending';

create table public.affiliate_offers (
  id uuid primary key default gen_random_uuid(), merchant text not null, title text not null,
  product_url text not null check(product_url ~ '^https://[^/@[:space:]]+(/|$)'),
  species text not null, condition text not null check(condition in ('any','cloudy','bright','windy','murky','clear')),
  code text not null default 'FASTFISHING' check(code='FASTFISHING'),
  discount_percent smallint not null default 10 check(discount_percent=10),
  priority smallint not null default 0, active boolean not null default false,
  starts_at timestamptz not null default now(), ends_at timestamptz,
  check(ends_at is null or ends_at>starts_at)
);
create index affiliate_lookup on public.affiliate_offers(species,priority desc) where active;
create table public.affiliate_clicks (
  offer_id uuid references public.affiliate_offers on delete cascade,
  click_day date not null, clicks bigint not null check(clicks>0), primary key(offer_id,click_day)
);
alter table public.water_alerts enable row level security;
alter table public.alert_jobs enable row level security;
alter table public.affiliate_offers enable row level security;
alter table public.affiliate_clicks enable row level security;
-- Only the Next server and scheduled worker have access to these tables.
revoke all on public.water_alerts, public.alert_jobs, public.affiliate_offers, public.affiliate_clicks from public, anon, authenticated;
grant select,insert,update,delete on public.water_alerts,public.alert_jobs,public.affiliate_offers,public.affiliate_clicks to service_role;

create function public.save_water_watch(owner_key text, w text, fish text, period text, sub jsonb)
returns uuid language plpgsql set search_path='' as $$
declare saved uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(owner_key,0));
  select id into saved from public.water_alerts where owner_hash=owner_key and water=w and species=fish and schedule=period;
  if saved is null and (select count(*) from public.water_alerts where owner_hash=owner_key)>=24 then
    raise exception 'watch_limit' using errcode='23514';
  end if;
  update public.water_alerts set subscription=sub where owner_hash=owner_key and subscription is distinct from sub;
  insert into public.water_alerts(owner_hash,water,species,schedule,subscription)
  values(owner_key,w,fish,period,sub) on conflict(owner_hash,water,species,schedule) do update set subscription=excluded.subscription
  returning id into saved;
  return saved;
end $$;
revoke all on function public.save_water_watch(text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.save_water_watch(text,text,text,text,jsonb) to service_role;

create function public.claim_weekend_jobs(target date) returns table
(alert_id uuid, token uuid, water text, species text, schedule text, subscription jsonb)
language plpgsql set search_path='' as $$
begin
  insert into public.alert_jobs(alert_id,weekend) select id,target from public.water_alerts
    on conflict do nothing;
  return query with candidates as (
    select j.alert_id from public.alert_jobs j where j.weekend=target and j.status='pending' and j.retry_at<=now()
    order by j.retry_at,j.alert_id limit 16 for update skip locked
  ), claimed as (
    update public.alert_jobs j set lease=gen_random_uuid(),retry_at=now()+interval '5 minutes'
    from candidates c where j.weekend=target and j.alert_id=c.alert_id returning j.alert_id,j.lease
  ) select a.id,c.lease,a.water,a.species,a.schedule,a.subscription from claimed c join public.water_alerts a on a.id=c.alert_id;
end $$;

create function public.click_offer(target uuid) returns text language plpgsql set search_path='' as $$
declare destination text;
begin
  select product_url into destination from public.affiliate_offers where id=target and active and
    starts_at<=now() and (ends_at is null or ends_at>now());
  if destination is null then return null; end if;
  insert into public.affiliate_clicks values(target,(now() at time zone 'Europe/Helsinki')::date,1)
  on conflict(offer_id,click_day) do update set clicks=public.affiliate_clicks.clicks+1;
  return destination;
end $$;
revoke all on function public.claim_weekend_jobs(date),public.click_offer(uuid) from public,anon,authenticated;
grant execute on function public.claim_weekend_jobs(date),public.click_offer(uuid) to service_role;
commit;
