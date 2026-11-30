-- Every day: teachers' ready earnings go to their Stripe accounts (Stripe then pays their bank on their own schedule).
select cron.unschedule('teacher-payouts') where exists (select 1 from cron.job where jobname = 'teacher-payouts');
select cron.schedule('teacher-payouts', '17 5 * * *', $job$ select net.http_post(
  url := 'https://geocnrdnmcvadmbfnuyn.supabase.co/functions/v1/payouts',
  headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='signup_reminders_cron_secret')),
  body := '{"action":"run_all"}'::jsonb) $job$);
