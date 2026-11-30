-- The hourly reminder job (it was set up by hand on 29 Nov; kept here so a new project gets it too).
-- Needs the vault secret 'signup_reminders_cron_secret' (same value as the function's CRON_SECRET).
-- Replace the project address below for staging / production.
select cron.unschedule('signup-reminders') where exists (select 1 from cron.job where jobname = 'signup-reminders');
select cron.schedule('signup-reminders', '23 * * * *', $job$ select net.http_post(
  url := 'https://geocnrdnmcvadmbfnuyn.supabase.co/functions/v1/signup-reminders',
  headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='signup_reminders_cron_secret')),
  body := '{}'::jsonb) $job$);
