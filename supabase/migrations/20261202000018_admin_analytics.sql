-- Admin website, part 4 (2 Dec 2026): growth numbers for the Analytics page. Counts only, never names or emails.
create or replace function public.admin_analytics() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
begin
  perform need_perm('analytics.read');
  return jsonb_build_object(
    'funnel', (select jsonb_build_object('accounts', count(*), 'confirmed', count(*) filter (where u.email_confirmed_at is not null or u.phone_confirmed_at is not null),
                 'profile_started', count(p.id), 'finished', count(*) filter (where p.signup_done), 'with_photo', count(*) filter (where p.signup_done and p.avatar_url is not null),
                 'active_7d', count(*) filter (where u.last_sign_in_at > now() - interval '7 days'), 'active_30d', count(*) filter (where u.last_sign_in_at > now() - interval '30 days'))
               from auth.users u left join profiles p on p.id = u.id where not is_team(u.id)),
    'per_day', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'accounts', (select count(*) from auth.users u where u.created_at::date = d::date and not is_team(u.id)),
                  'finished', (select count(*) from auth.users u join profiles p on p.id = u.id where u.created_at::date = d::date and p.signup_done and not is_team(u.id))) order by d desc), '[]'::jsonb)
                from generate_series(current_date - 13, current_date, interval '1 day') d),
    'countries', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (select country_code as code, count(*) as n from profiles where signup_done group by 1 order by 2 desc, 1 limit 15) x),
    'plans', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (select plan, count(*) as n from profiles where signup_done group by 1 order by 2 desc) x),
    'learning', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (select language_code as code, count(*) as n from user_languages where kind = 'learning' group by 1 order by 2 desc, 1 limit 15) x),
    'speaks', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (select language_code as code, count(*) as n from user_languages where kind = 'native' group by 1 order by 2 desc, 1 limit 15) x),
    'sign_in', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (select coalesce(raw_app_meta_data ->> 'provider', 'unknown') as method, count(*) as n from auth.users u where not is_team(u.id) group by 1 order by 2 desc) x),
    'teachers', (select count(*) from profiles where is_teacher), 'suspended', (select count(*) from profiles where suspended),
    'reports_open', (select count(*) from reports where status = 'open'));
end $$;
revoke all on function public.admin_analytics() from public, anon;
grant execute on function public.admin_analytics() to authenticated;
