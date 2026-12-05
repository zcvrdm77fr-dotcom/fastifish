begin;
create schema if not exists extensions;
create extension if not exists postgis with schema extensions;
grant usage on schema extensions to authenticated;
set local search_path = public, extensions, pg_catalog;

-- This feature uses Finland's metric ETRS-TM35FIN projection, EPSG:3067.
create schema if not exists radar_private;
revoke all on schema radar_private from public, anon, authenticated;

create type public.radar_species as enum ('hauki','kuha','ahven','taimen');

create table public.radar_catches (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null,
  caught_at timestamptz not null check (isfinite(caught_at)),
  species public.radar_species not null,
  water_kind text not null check(water_kind in ('lake','sea')),
  weight_g integer check (weight_g between 1 and 100000),
  latitude double precision not null check(latitude between 59 and 71),
  longitude double precision not null check(longitude between 18 and 33),
  spot extensions.geography(point,4326) generated always as
    (extensions.st_setsrid(extensions.st_makepoint(longitude,latitude),4326)::extensions.geography) stored,
  lure text not null check(length(lure) between 1 and 100),
  weather jsonb check(jsonb_typeof(weather)='object' and octet_length(weather::text)<8192),
  share_live boolean not null default false,
  primary key(owner_id,id)
);
create index radar_diary_time on public.radar_catches(owner_id,caught_at desc);
create index radar_diary_spots on public.radar_catches using gist(spot);
alter table public.radar_catches enable row level security;
revoke all on public.radar_catches from public,anon,authenticated;
grant select,insert,delete on public.radar_catches to authenticated;
create policy read_own on public.radar_catches for select to authenticated using(owner_id=(select auth.uid()));
create policy add_own on public.radar_catches for insert to authenticated with check(
 owner_id=(select auth.uid()) and caught_at <= now()+interval '10 minutes'
);
create policy delete_own on public.radar_catches for delete to authenticated using(owner_id=(select auth.uid()));

-- Public projection has its own random id, no author, no original id, no free text.
create table public.radar_live (
  event_id uuid primary key default gen_random_uuid(),
  species public.radar_species not null,
  weight_g integer,
  time_bucket timestamptz not null,
  area extensions.geography(point,4326) not null
);
create index radar_live_area on public.radar_live using gist(area);
create index radar_live_time on public.radar_live(time_bucket desc);
alter table public.radar_live enable row level security;
revoke all on public.radar_live from public,anon,authenticated;
grant select on public.radar_live to authenticated;
create policy recent_live on public.radar_live for select to authenticated
using(time_bucket >= now()-interval '24 hours');

create table radar_private.links (
  owner_id uuid not null, catch_id uuid not null, event_id uuid not null unique,
  primary key(owner_id,catch_id)
);
alter table radar_private.links enable row level security;
revoke all on radar_private.links from public,anon,authenticated;

create function radar_private.blur(p extensions.geography) returns extensions.geography
language sql immutable strict set search_path='' as $$
 select extensions.st_transform(extensions.st_snaptogrid(
    extensions.st_transform(p::extensions.geometry,3067),5000),4326)::extensions.geography
$$;

create function radar_private.project_catch() returns trigger
language plpgsql security definer set search_path='' as $$
declare eid uuid;
begin
 if tg_op='DELETE' then
   delete from radar_private.links where owner_id=old.owner_id and catch_id=old.id returning event_id into eid;
   delete from public.radar_live where event_id=eid;
 elsif new.share_live and new.caught_at>=now()-interval '24 hours' then
   insert into public.radar_live(species,weight_g,time_bucket,area)
   values(new.species,round(new.weight_g/100.0)*100,
     date_bin(interval '5 minutes',new.caught_at,timestamptz '2000-01-01 UTC'),radar_private.blur(new.spot))
   returning event_id into eid;
   insert into radar_private.links values(new.owner_id,new.id,eid);
 end if;
 return null;
end $$;
revoke all on function radar_private.blur(extensions.geography),radar_private.project_catch() from public,anon,authenticated;
create trigger radar_project after insert or delete on public.radar_catches
 for each row execute function radar_private.project_catch();

-- RPC compares distances to public grid centres only. Repeated queries therefore
-- cannot refine the location inside a grid cell. Return no raw location.
create function public.radar_nearby(lat double precision, lon double precision)
returns table(event_id uuid,species public.radar_species,weight_g integer,time_bucket timestamptz)
language sql stable security invoker set search_path='' as $$
 select e.event_id,e.species,e.weight_g,e.time_bucket from public.radar_live e
 where lat between 59 and 71 and lon between 18 and 33
 and e.time_bucket>=now()-interval '24 hours'
 and extensions.st_dwithin(e.area,extensions.st_setsrid(extensions.st_makepoint(lon,lat),4326)::extensions.geography,10000)
 order by e.time_bucket desc,e.event_id limit 40
$$;
revoke all on function public.radar_nearby(double precision,double precision) from public,anon;
grant execute on function public.radar_nearby(double precision,double precision) to authenticated;
-- Realtime carries only an invalidation, never a row or a diary identifier.
create policy radar_receive_invalidation on realtime.messages for select to authenticated
using ((select realtime.topic())='fastfishin:radar' and extension='broadcast');
create function radar_private.notify_live() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform realtime.send('{}'::jsonb,'changed','fastfishin:radar',true);
 return null;
end $$;
revoke all on function radar_private.notify_live() from public,anon,authenticated;
create trigger radar_signal after insert or delete on public.radar_live
 for each row execute function radar_private.notify_live();
commit;
