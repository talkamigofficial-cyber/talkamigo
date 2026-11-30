-- Each person's time zone, taken from their phone (30 Nov 2026).
-- Lets chats and profiles show "their local time". Updated automatically when the phone's time zone changes (travel).
alter table public.profiles add column if not exists time_zone text;
alter table public.profiles drop constraint if exists profiles_time_zone_check;
alter table public.profiles add constraint profiles_time_zone_check
  check (time_zone is null or (length(time_zone) between 3 and 64 and time_zone ~ '^[A-Za-z][A-Za-z0-9_+/-]*$'));
