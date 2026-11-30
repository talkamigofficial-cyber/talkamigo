-- Gender (founder, 30 Nov 2026): asked at sign-up, required, Woman / Man / Non-binary (no "prefer not to say"),
-- shown as a small pill with the age. Fixed after sign-up: only TalkAmigo support can change it (like country and birthday).
update public.profiles set gender = null where gender = 'unspecified';
alter table public.profiles drop constraint if exists profiles_gender_check;
alter table public.profiles add constraint profiles_gender_check check (gender is null or gender in ('woman','man','non_binary'));

create or replace function public.profiles_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.id is distinct from old.id
       or new.plan is distinct from old.plan
       or new.is_teacher is distinct from old.is_teacher
       or new.role is distinct from old.role
       or new.username is distinct from old.username
       or new.username_changed_at is distinct from old.username_changed_at
       or new.created_at is distinct from old.created_at
       or new.country_code is distinct from old.country_code
       or (old.gender is not null and new.gender is distinct from old.gender) then
      raise exception 'not_allowed' using hint = 'This field can only be changed by TalkAmigo.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

-- sign-up now takes the gender too (required)
drop function if exists public.complete_signup(text, text, date, text, text, boolean);
create or replace function public.complete_signup(
  p_username text, p_display_name text, p_birthdate date, p_country_code text,
  p_city text default null, p_show_city boolean default true, p_gender text default null
) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); prob text; yrs int; row public.profiles;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from profiles where id = uid) then raise exception 'already_signed_up'; end if;
  if p_gender is null or p_gender not in ('woman','man','non_binary') then raise exception 'gender_required'; end if;
  if p_birthdate is null or p_birthdate > current_date then raise exception 'bad_birthdate'; end if;
  yrs := extract(year from age(current_date, p_birthdate));
  if yrs < (cfg('min_age'))::int then raise exception 'under_age' using hint = 'TalkAmigo is 18+.'; end if;
  if yrs > 120 then raise exception 'bad_birthdate'; end if;
  prob := username_problem(p_username);
  if prob is not null then raise exception 'username_%', prob; end if;
  if p_display_name ~* '(https?://|www\.|@[a-z0-9-]+\.[a-z]{2,}|\d{6,})' then raise exception 'name_contact_details'; end if;
  insert into profiles (id, username, display_name, country_code, city, show_city, gender)
  values (uid, lower(btrim(p_username)), btrim(p_display_name), upper(p_country_code), nullif(btrim(p_city), ''), coalesce(p_show_city, true), p_gender)
  returning * into row;
  insert into profile_private (id, birthdate) values (uid, p_birthdate);
  return row;
end $$;
revoke all on function public.complete_signup(text, text, date, text, text, boolean, text) from public, anon;
grant execute on function public.complete_signup(text, text, date, text, text, boolean, text) to authenticated, service_role;
