-- Run after the migration, inside an ephemeral database. Roll back all fixtures.
begin;
do $$
declare a uuid; b uuid; deal uuid; count_jobs int;
begin
  if has_table_privilege('anon','public.water_alerts','select') or
     has_table_privilege('authenticated','public.affiliate_clicks','insert') or
     has_function_privilege('anon','public.click_offer(uuid)','execute')
  then raise exception 'private data exposed'; end if;
  a:=public.save_water_watch(repeat('a',64),'nasijarvi-ruovesi','kuha','weekends','{"endpoint":"test-fixture"}');
  b:=public.save_water_watch(repeat('a',64),'nasijarvi-ruovesi','kuha','weekends','{"endpoint":"test-rotation"}');
  if a<>b then raise exception 'subscription retry duplicated watch'; end if;
  select count(*) into count_jobs from public.claim_weekend_jobs(date '2030-01-05') where alert_id=a;
  if count_jobs<>1 then raise exception 'watch not claimed'; end if;
  select count(*) into count_jobs from public.claim_weekend_jobs(date '2030-01-05') where alert_id=a;
  if count_jobs<>0 then raise exception 'duplicate lease'; end if;
  insert into public.affiliate_offers(merchant,title,product_url,species,condition)
    values('Test','Test','https://example.org/lure','kuha','cloudy') returning id into deal;
  if public.click_offer(deal) is not null then raise exception 'inactive campaign'; end if;
  update public.affiliate_offers set active=true where id=deal;
  perform public.click_offer(deal); perform public.click_offer(deal);
  if (select clicks from public.affiliate_clicks where offer_id=deal)<>2 then raise exception 'incorrect attribution'; end if;
  delete from public.water_alerts where id=a;
  if exists(select from public.alert_jobs where alert_id=a) then raise exception 'orphaned watch'; end if;
end $$;
rollback;
