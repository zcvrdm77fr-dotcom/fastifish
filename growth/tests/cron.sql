-- Execute the actual scheduled SQL on the empty CI vault. No outbound call should be queued.
do $$
declare scheduled text;
begin
  select command into strict scheduled from cron.job where jobname='fastfishin-weekend-watch';
  execute scheduled;
end $$;
