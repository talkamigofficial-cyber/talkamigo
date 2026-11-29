-- Tighten function access after Supabase's security check (29 Nov 2026).
-- cfg() is internal (used by the server functions), rls_auto_enable() is Supabase's own helper: nobody calls them from the app.
-- Username checks only after signing in (you sign in with your email/phone code first, then pick a username), so strangers
-- can't use them to list taken names.
alter function public.profiles_guard() set search_path = public;
revoke execute on function public.cfg(text) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_proc where proname = 'rls_auto_enable' and pronamespace = 'public'::regnamespace) then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;
revoke execute on function public.username_available(text) from anon;
revoke execute on function public.username_problem(text) from anon;
revoke execute on function public.username_available(text) from public;
grant execute on function public.username_available(text) to authenticated;
