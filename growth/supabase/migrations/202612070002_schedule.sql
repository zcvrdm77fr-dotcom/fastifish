begin;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault with schema vault;
-- The function checks the Helsinki clock, including daylight-saving transitions.
-- Vault secrets are provisioned by the operator. No network request is made before both exist.
select cron.schedule('fastfishin-weekend-watch','*/5 6-19 * * 4,5',$job$
  select net.http_post(
    url := rtrim(u.decrypted_secret,'/')||'/functions/v1/weekend-alerts',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||k.decrypted_secret),
    body := '{}'::jsonb,timeout_milliseconds:=45000
  ) from vault.decrypted_secrets u cross join vault.decrypted_secrets k
  where u.name='ff_growth_supabase_url' and k.name='ff_growth_worker_secret';
$job$);
commit;
