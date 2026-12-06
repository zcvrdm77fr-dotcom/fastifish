-- Run against an isolated database after applying the migration.
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
insert into public.radar_catches(id,caught_at,species,latitude,longitude,lure,water_kind,share_live)
values ('10000000-0000-4000-8000-000000000001',now(),'kuha',61.50123,23.75123,'Jigi','lake',true),
('10000000-0000-4000-8000-000000000002',now(),'hauki',61.503,23.752,'Lusikka','lake',false);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$begin
 if exists(select from public.radar_catches) then raise exception 'private diary leakage'; end if;
 if (select count(*) from public.radar_nearby(61.5,23.75))<>1 then raise exception 'unexpected shared rows'; end if;
 if exists(select from public.radar_nearby(67,26)) then raise exception 'outside radius'; end if;
 if exists(select from public.radar_live where extensions.st_dwithin(area,extensions.st_setsrid(extensions.st_makepoint(23.75123,61.50123),4326)::extensions.geography,1)) then raise exception 'exact position'; end if;
 if has_table_privilege('authenticated','public.radar_live','INSERT') then raise exception 'public writer'; end if;
 if exists(select from pg_publication_tables where pubname='supabase_realtime' and tablename='radar_catches') then raise exception 'private publication'; end if;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$begin
 if (select count(*) from public.radar_catches)<>2 then raise exception 'missing own catch'; end if;
end$$;
delete from public.radar_catches where share_live;
do $$begin
 if exists(select from public.radar_live) then raise exception 'projection survived owner deletion'; end if;
end$$;
reset role;
rollback;
