-- Real profiles, part 2 (29 Nov 2026): interests, personal details and profile photos on the server.
alter table public.profiles add column if not exists interests text[] not null default '{}';
alter table public.profiles add column if not exists details jsonb not null default '{}'::jsonb;   -- mbti, zodiac, hometown, job, school, places
alter table public.profiles drop constraint if exists profiles_gender_check;
alter table public.profiles add constraint profiles_gender_check check (gender is null or gender in ('woman','man','non_binary','unspecified'));
alter table public.profiles drop constraint if exists profiles_interests_check;
alter table public.profiles add constraint profiles_interests_check check (cardinality(interests) <= 60);
alter table public.profiles drop constraint if exists profiles_details_size;
alter table public.profiles add constraint profiles_details_size check (pg_column_size(details) < 4000);
-- the photo must be a picture stored in our own storage (no links to other websites)
alter table public.profiles drop constraint if exists profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check check (avatar_url is null or avatar_url like 'https://geocnrdnmcvadmbfnuyn.supabase.co/storage/v1/object/public/avatars/%');

-- Profile photos: a public bucket (anyone signed in can see photos), but each person can only upload/replace/delete
-- files in their own folder avatars/<their id>/…  Max 2 MB, images only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "avatars: upload to own folder" on storage.objects;
create policy "avatars: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars: replace own" on storage.objects;
create policy "avatars: replace own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars: delete own" on storage.objects;
create policy "avatars: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars: read own list" on storage.objects;
create policy "avatars: read own list" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
