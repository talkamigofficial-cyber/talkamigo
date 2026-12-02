-- Admin website, part 3 (2 Dec 2026): things the app, the public website and the admin site all share.
--   1. Catalogue: plans, gifts, coin packs (one copy; the app and the website read it, the team edits it).
--   2. Reports: what people report in the app, and the team's decision.
--   3. Website content: pages, posts, legal texts, banners (draft → published, versions, scheduled), site settings, enquiries.
-- Reading published things is open to everyone; every change goes through a permission-checked, audited function.

-- ── 1. Catalogue ──
create table if not exists public.plans (
  key        text primary key check (key ~ '^[a-z_]{2,20}$'),
  name       text not null, tagline text not null default '',
  benefits   jsonb not null default '[]'::jsonb check (jsonb_typeof(benefits) = 'array'),   -- short lines shown on the paywall and the website
  products   jsonb not null default '[]'::jsonb check (jsonb_typeof(products) = 'array'),   -- [{id, period, ref_price_minor, currency}] reference prices; the stores decide the real local price
  active     boolean not null default true, sort int not null default 0, updated_at timestamptz not null default now());
create table if not exists public.gifts (
  key        text primary key check (key ~ '^[a-z0-9_]{2,30}$'),
  name       text not null, emoji text not null default '',
  coins      int not null check (coins > 0 and coins % 4 = 0),        -- multiples of 4 so Diamonds are whole numbers
  category   text not null default 'popular' check (category in ('popular','love','luxury','seasonal')),
  starts_at  timestamptz, ends_at timestamptz,                        -- seasonal gifts
  active     boolean not null default true, sort int not null default 0, updated_at timestamptz not null default now());
create table if not exists public.coin_packs (
  product_id text primary key check (product_id ~ '^[a-z0-9_]{3,40}$'),   -- the id in App Store Connect / Google Play
  coins      int not null check (coins > 0),
  ref_price_minor int not null check (ref_price_minor > 0), currency text not null default 'eur',
  active     boolean not null default true, sort int not null default 0, updated_at timestamptz not null default now());

insert into public.plans (key, name, tagline, benefits, products, sort) values
 ('standard','Standard','Free','["3 hours of rooms a day","6 people on stage","Profile views: number only"]','[]',1),
 ('plus','Plus','More ways to practise','["Rooms with no time limit","10 people on stage","See who viewed your profile","Browse profiles privately","Live subtitles","Chat backup","No promo screens","A free first boost"]',
   '[{"id":"plus_weekly","period":"week","ref_price_minor":299,"currency":"eur"},{"id":"plus_monthly","period":"month","ref_price_minor":999,"currency":"eur"},{"id":"plus_yearly","period":"year","ref_price_minor":7999,"currency":"eur"}]',2),
 ('infinity','Infinity','Everything, for life','["Everything in Plus","720p live video","One-time purchase, not a subscription"]','[{"id":"infinity_lifetime","period":"once","ref_price_minor":19999,"currency":"eur"}]',3)
on conflict (key) do nothing;
insert into public.gifts (key, name, emoji, coins, category, sort) values
 ('wave','Wave','👋',4,'popular',1),('rose','Rose','🌹',20,'love',2),('cafe','Café','☕',40,'popular',3),('ghost','Ghost','👻',100,'seasonal',4),
 ('big_heart','Big heart','💖',200,'love',5),('mic_drop','Mic drop','🎤',500,'popular',6),('rocket','Rocket','🚀',1000,'luxury',7),('crown','Crown','👑',3000,'luxury',8)
on conflict (key) do nothing;
insert into public.coin_packs (product_id, coins, ref_price_minor, sort) values
 ('coins_60',60,99,1),('coins_310',310,499,2),('coins_630',630,999,3),('coins_3200',3200,4999,4),('coins_6500',6500,9999,5)
on conflict (product_id) do nothing;
insert into public.app_config (key, value) values
 ('diamond_rate_pct','25'), ('gift_daily_limit_coins','20000'), ('gift_confirm_from_coins','500'), ('gift_secure_from_coins','1000'),
 ('room_daily_seconds_standard','10800'), ('stage_seats','{"standard":6,"plus":10,"infinity":10}'),
 ('boost_prices','{"profile":{"coins":300,"minutes":30},"flick":{"coins":150,"minutes":60},"room":{"coins":100,"minutes":15},"live":{"coins":200,"minutes":15}}')
on conflict (key) do nothing;

alter table public.plans enable row level security; alter table public.gifts enable row level security; alter table public.coin_packs enable row level security;
drop policy if exists "everyone reads plans" on public.plans; create policy "everyone reads plans" on public.plans for select to anon, authenticated using (active);
drop policy if exists "team reads all plans" on public.plans; create policy "team reads all plans" on public.plans for select to authenticated using (is_team());
drop policy if exists "everyone reads gifts" on public.gifts; create policy "everyone reads gifts" on public.gifts for select to anon, authenticated using (active);
drop policy if exists "team reads all gifts" on public.gifts; create policy "team reads all gifts" on public.gifts for select to authenticated using (is_team());
drop policy if exists "everyone reads coin packs" on public.coin_packs; create policy "everyone reads coin packs" on public.coin_packs for select to anon, authenticated using (active);
drop policy if exists "team reads all coin packs" on public.coin_packs; create policy "team reads all coin packs" on public.coin_packs for select to authenticated using (is_team());
revoke insert, update, delete, truncate on public.plans, public.gifts, public.coin_packs from anon, authenticated;
grant select on public.plans, public.gifts, public.coin_packs to anon, authenticated;

-- one save function for the three lists (adds or changes a row; rows are switched off, never deleted, so history stays)
create or replace function public.admin_catalog_save(p_list text, p_row jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text; old jsonb; new jsonb;
begin
  perform need_perm('config.write');
  if p_list = 'plans' then
    k := p_row ->> 'key'; select to_jsonb(t) into old from plans t where key = k;
    if old is null then raise exception 'unknown_key'; end if;      -- plans are fixed (the server's rules depend on them); only their texts and products change
    update plans set name = coalesce(nullif(btrim(p_row ->> 'name'), ''), name), tagline = coalesce(p_row ->> 'tagline', tagline),
      benefits = coalesce(p_row -> 'benefits', benefits), products = coalesce(p_row -> 'products', products),
      sort = coalesce((p_row ->> 'sort')::int, sort), updated_at = now() where key = k;
    select to_jsonb(t) into new from plans t where key = k;
  elsif p_list = 'gifts' then
    k := p_row ->> 'key'; select to_jsonb(t) into old from gifts t where key = k;
    insert into gifts (key, name, emoji, coins, category, starts_at, ends_at, active, sort)
      values (k, btrim(p_row ->> 'name'), coalesce(p_row ->> 'emoji', ''), (p_row ->> 'coins')::int, coalesce(p_row ->> 'category', 'popular'),
              nullif(p_row ->> 'starts_at', '')::timestamptz, nullif(p_row ->> 'ends_at', '')::timestamptz, coalesce((p_row ->> 'active')::boolean, true), coalesce((p_row ->> 'sort')::int, 100))
    on conflict (key) do update set name = excluded.name, emoji = excluded.emoji, coins = excluded.coins, category = excluded.category,
      starts_at = excluded.starts_at, ends_at = excluded.ends_at, active = excluded.active, sort = excluded.sort, updated_at = now();
    select to_jsonb(t) into new from gifts t where key = k;
  elsif p_list = 'coin_packs' then
    k := p_row ->> 'product_id'; select to_jsonb(t) into old from coin_packs t where product_id = k;
    insert into coin_packs (product_id, coins, ref_price_minor, currency, active, sort)
      values (k, (p_row ->> 'coins')::int, (p_row ->> 'ref_price_minor')::int, lower(coalesce(p_row ->> 'currency', 'eur')), coalesce((p_row ->> 'active')::boolean, true), coalesce((p_row ->> 'sort')::int, 100))
    on conflict (product_id) do update set coins = excluded.coins, ref_price_minor = excluded.ref_price_minor, currency = excluded.currency, active = excluded.active, sort = excluded.sort, updated_at = now();
    select to_jsonb(t) into new from coin_packs t where product_id = k;
  else raise exception 'unknown_list'; end if;
  if new is null or coalesce(new ->> 'name', 'x') = '' then raise exception 'value_required'; end if;
  perform audit_write(p_list || case when old is null then '.added' else '.changed' end, k, old, new);
  return new;
end $$;

-- ── 2. Reports ──
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users (id) on delete set null,
  target_kind text not null check (target_kind in ('profile','message','flick','comment','room','live','lesson','club','call','sound')),
  target_id   text not null check (length(target_id) between 1 and 100),
  target_user uuid references auth.users (id) on delete set null,     -- the person behind what was reported
  reason      text not null check (reason in ('spam','harassment','hate','nudity','violence','scam','underage','danger','other')),
  note        text check (length(note) <= 1000),
  evidence    jsonb,                                                   -- e.g. the reported message and the 10 before it
  severity    int not null default 2,                                  -- 1 = top priority (danger, underage)
  status      text not null default 'open' check (status in ('open','actioned','dismissed')),
  decision    text, decided_by uuid, decided_at timestamptz,
  created_at  timestamptz not null default now());
create index if not exists reports_queue on public.reports (status, severity, created_at);
create index if not exists reports_mine on public.reports (reporter_id, created_at desc);
alter table public.reports enable row level security;
drop policy if exists "you see your own reports" on public.reports;
create policy "you see your own reports" on public.reports for select to authenticated using (reporter_id = auth.uid());
revoke all on public.reports from anon, authenticated;
grant select (id, target_kind, target_id, reason, status, created_at, decided_at, reporter_id) on public.reports to authenticated;   -- your own reports and their status, not the team's notes

-- the app calls this
create or replace function public.report_create(p_kind text, p_id text, p_reason text, p_note text default null, p_target_user uuid default null, p_evidence jsonb default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); rid uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_target_user = me then raise exception 'not_yourself'; end if;
  if (select count(*) from reports where reporter_id = me and created_at > now() - interval '1 hour') >= 20 then raise exception 'too_many'; end if;
  if pg_column_size(p_evidence) > 20000 then raise exception 'too_big'; end if;
  select id into rid from reports where reporter_id = me and target_kind = p_kind and target_id = p_id and status = 'open';
  if rid is not null then return rid; end if;                           -- same thing reported twice = one report
  insert into reports (reporter_id, target_kind, target_id, target_user, reason, note, evidence, severity)
    values (me, p_kind, p_id, p_target_user, p_reason, nullif(btrim(p_note), ''), p_evidence, case when p_reason in ('danger','underage') then 1 else 2 end)
    returning id into rid;
  return rid;
end $$;

create or replace function public.admin_reports(p_status text default 'open') returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform need_perm('moderation.read');
  return (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
    select r.id, r.target_kind, r.target_id, r.target_user, r.reason, r.note, r.evidence, r.severity, r.status, r.decision, r.created_at, r.decided_at,
           rp.display_name as reporter_name, rp.username as reporter_username, r.reporter_id,
           tp.display_name as target_name, tp.username as target_username, coalesce(tp.suspended, false) as target_suspended,
           (select count(*) from reports o where o.target_user = r.target_user and o.id <> r.id) as other_reports,
           (select s.email from staff s where s.user_id = r.decided_by) as decided_by
    from reports r left join profiles rp on rp.id = r.reporter_id left join profiles tp on tp.id = r.target_user
    where r.status = coalesce(p_status, 'open') order by case when r.status = 'open' then r.severity end, r.created_at desc limit 200) x);
end $$;

create or replace function public.admin_report_decide(p_id uuid, p_status text, p_decision text) returns void
language plpgsql security definer set search_path = public as $$
declare why text := btrim(coalesce(p_decision, ''));
begin
  perform need_perm('moderation.act');
  if p_status not in ('actioned','dismissed') then raise exception 'bad_value'; end if;
  if length(why) < 5 then raise exception 'reason_required'; end if;
  update reports set status = p_status, decision = left(why, 500), decided_by = auth.uid(), decided_at = now() where id = p_id and status = 'open';
  if not found then raise exception 'not_open'; end if;
  perform audit_write('report.' || p_status, p_id::text, null, jsonb_build_object('decision', why));
end $$;

-- ── 3. Website content ──
create table if not exists public.site_content (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('page','post','legal','banner')),
  slug        text not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,60}$'),
  locale      text not null default 'en' check (locale ~ '^[a-z]{2}$'),
  draft       jsonb not null default '{}'::jsonb,       -- {title, description, blocks:[…], seo:{…}} being edited
  published   jsonb,                                    -- what visitors see (null = never published)
  published_at timestamptz, publish_at timestamptz,     -- publish_at = "publish this draft automatically at…"
  version     int not null default 0,
  updated_by  uuid, updated_at timestamptz not null default now(), created_at timestamptz not null default now(),
  unique (kind, slug, locale));
create table if not exists public.site_versions (
  content_id uuid not null references public.site_content (id) on delete cascade, version int not null,
  data jsonb not null, published_by uuid, published_at timestamptz not null default now(), primary key (content_id, version));
create table if not exists public.site_settings (
  id boolean primary key default true check (id), data jsonb not null default '{}'::jsonb, updated_by uuid, updated_at timestamptz not null default now());
insert into public.site_settings (id, data) values (true, '{"maintenance":false,"maintenance_message":"We are making TalkAmigo better. Back very soon.","brand":{"color":"#E0101F","tagline":"Speak. Connect. Belong."},"nav":[],"footer":[],"locales":["en"],"contact_email":""}') on conflict do nothing;
create table if not exists public.site_enquiries (
  id uuid primary key default gen_random_uuid(), name text not null check (length(name) between 1 and 80), email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 200),
  topic text check (length(topic) <= 80), message text not null check (length(message) between 5 and 4000), locale text,
  status text not null default 'new' check (status in ('new','answered','closed')), handled_by uuid, handled_at timestamptz, created_at timestamptz not null default now());
alter table public.site_content enable row level security; alter table public.site_versions enable row level security;
alter table public.site_settings enable row level security; alter table public.site_enquiries enable row level security;   -- no policies: functions only
revoke all on public.site_content, public.site_versions, public.site_settings, public.site_enquiries from anon, authenticated;

-- what the public website (and the app) may read: published content only
create or replace function public.site_public(p_kind text default null, p_slug text default null, p_locale text default 'en') returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'settings', (select data from site_settings),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('kind', c.kind, 'slug', c.slug, 'locale', c.locale, 'published_at', c.published_at,
                 'content', case when p_slug is null then c.published - 'blocks' else c.published end) order by c.published_at desc), '[]'::jsonb)
              from site_content c where c.published is not null and (p_kind is null or c.kind = p_kind) and (p_slug is null or c.slug = p_slug)
                and c.locale = coalesce((select x.locale from site_content x where x.kind = c.kind and x.slug = c.slug and x.locale = p_locale and x.published is not null), 'en')),
    'plans', (select coalesce(jsonb_agg(to_jsonb(p) order by p.sort), '[]'::jsonb) from plans p where p.active))
$$;
grant execute on function public.site_public(text, text, text) to anon, authenticated;

create or replace function public.site_enquiry_send(p_name text, p_email text, p_message text, p_topic text default null, p_locale text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from site_enquiries where created_at > now() - interval '1 hour') >= 60
     or (select count(*) from site_enquiries where email = lower(btrim(p_email)) and created_at > now() - interval '1 day') >= 5 then raise exception 'too_many'; end if;
  insert into site_enquiries (name, email, message, topic, locale) values (btrim(p_name), lower(btrim(p_email)), btrim(p_message), nullif(btrim(p_topic), ''), p_locale);
end $$;
grant execute on function public.site_enquiry_send(text, text, text, text, text) to anon, authenticated;

create or replace function public.admin_site_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform need_perm('website.read');
  return jsonb_build_object('settings', (select data from site_settings),
    'new_enquiries', case when has_perm('support.read') or has_perm('website.edit') then (select count(*) from site_enquiries where status = 'new') end,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'slug', c.slug, 'locale', c.locale, 'title', c.draft ->> 'title', 'version', c.version,
        'published_at', c.published_at, 'publish_at', c.publish_at, 'updated_at', c.updated_at, 'changed', c.published is null or c.draft is distinct from c.published,
        'live', c.published is not null, 'updated_by', (select email from staff s where s.user_id = c.updated_by)) order by c.kind, c.slug, c.locale), '[]'::jsonb) from site_content c));
end $$;

create or replace function public.admin_site_get(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform need_perm('website.read');
  return (select to_jsonb(c) || jsonb_build_object('versions', (select coalesce(jsonb_agg(jsonb_build_object('version', v.version, 'published_at', v.published_at, 'title', v.data ->> 'title',
            'by', (select email from staff s where s.user_id = v.published_by)) order by v.version desc), '[]'::jsonb) from site_versions v where v.content_id = c.id))
          from site_content c where c.id = p_id);
end $$;

-- save a draft (new item when p_id is null). Translators may save too, but only items that are not English.
create or replace function public.admin_site_save(p_id uuid, p_kind text, p_slug text, p_locale text, p_draft jsonb, p_publish_at timestamptz default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare rid uuid := p_id; loc text := lower(coalesce(p_locale, 'en'));
begin
  if not (has_perm('website.edit') or (has_perm('website.translate') and loc <> 'en')) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p_draft) <> 'object' or coalesce(btrim(p_draft ->> 'title'), '') = '' then raise exception 'title_required'; end if;
  if pg_column_size(p_draft) > 300000 then raise exception 'too_big'; end if;
  if p_publish_at is not null and not has_perm('website.publish') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if rid is null then
    insert into site_content (kind, slug, locale, draft, publish_at, updated_by) values (p_kind, lower(btrim(p_slug)), loc, p_draft, p_publish_at, auth.uid()) returning id into rid;
    perform audit_write('website.created', rid::text, null, jsonb_build_object('kind', p_kind, 'slug', p_slug, 'locale', loc));
  else
    update site_content set draft = p_draft, publish_at = p_publish_at, updated_by = auth.uid(), updated_at = now()
      where id = rid and (has_perm('website.edit') or locale <> 'en');
    if not found then raise exception 'not_found'; end if;
  end if;
  return rid;
end $$;

create or replace function public.site_publish_now(p_id uuid, p_by uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c site_content;
begin
  select * into c from site_content where id = p_id for update;
  if c.id is null then raise exception 'not_found'; end if;
  update site_content set published = draft, published_at = now(), publish_at = null, version = version + 1 where id = p_id;
  insert into site_versions (content_id, version, data, published_by) values (p_id, c.version + 1, c.draft, p_by);
end $$;
revoke all on function public.site_publish_now(uuid, uuid) from public, anon, authenticated;

create or replace function public.admin_site_publish(p_id uuid, p_action text default 'publish', p_version int default null) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  perform need_perm('website.publish');
  if p_action = 'publish' then perform site_publish_now(p_id, auth.uid());
  elsif p_action = 'unpublish' then update site_content set published = null, published_at = null, publish_at = null where id = p_id; if not found then raise exception 'not_found'; end if;
  elsif p_action = 'restore' then          -- an older version becomes the draft again (publish it to make it live)
    select data into d from site_versions where content_id = p_id and version = p_version; if d is null then raise exception 'not_found'; end if;
    update site_content set draft = d, updated_by = auth.uid(), updated_at = now() where id = p_id;
  else raise exception 'bad_value'; end if;
  perform audit_write('website.' || p_action, p_id::text, null, jsonb_build_object('version', p_version));
end $$;

create or replace function public.site_publish_due() returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select id, updated_by from site_content where publish_at is not null and publish_at <= now() loop
    perform site_publish_now(r.id, r.updated_by); perform audit_write('website.publish_scheduled', r.id::text, null, null);
  end loop;
end $$;
revoke all on function public.site_publish_due() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'site-publish-due';
select cron.schedule('site-publish-due', '*/5 * * * *', $job$ select public.site_publish_due(); $job$);

create or replace function public.admin_site_settings_set(p_data jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare old jsonb;
begin
  perform need_perm('website.publish');       -- settings go live at once (maintenance mode, menu, colours), so they need the publish permission
  if jsonb_typeof(p_data) <> 'object' or pg_column_size(p_data) > 50000 then raise exception 'bad_value'; end if;
  select data into old from site_settings;
  update site_settings set data = p_data, updated_by = auth.uid(), updated_at = now() where id;
  perform audit_write('website.settings', 'site', old, p_data);
end $$;

create or replace function public.admin_enquiries(p_status text default 'new') returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not (has_perm('support.read') or has_perm('website.edit')) then raise exception 'not_allowed' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(e) order by e.created_at desc), '[]'::jsonb) from (select * from site_enquiries where status = coalesce(p_status, 'new') limit 200) e);
end $$;
create or replace function public.admin_enquiry_set(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (has_perm('support.act') or has_perm('website.edit')) then raise exception 'not_allowed' using errcode = '42501'; end if;
  update site_enquiries set status = p_status, handled_by = auth.uid(), handled_at = now() where id = p_id;
  if not found then raise exception 'not_found'; end if;
  perform audit_write('enquiry.' || p_status, p_id::text, null, null);
end $$;

-- pictures for the website: a public folder; only people who may edit the website can add or remove files
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('site', 'site', true, 5242880, array['image/png','image/jpeg','image/webp','image/svg+xml','image/gif']) on conflict (id) do nothing;
drop policy if exists "website editors add pictures" on storage.objects;
create policy "website editors add pictures" on storage.objects for insert to authenticated with check (bucket_id = 'site' and public.has_perm('website.edit'));
drop policy if exists "website editors remove pictures" on storage.objects;
create policy "website editors remove pictures" on storage.objects for delete to authenticated using (bucket_id = 'site' and public.has_perm('website.edit'));
drop policy if exists "website editors list pictures" on storage.objects;
create policy "website editors list pictures" on storage.objects for select to authenticated using (bucket_id = 'site' and public.has_perm('website.read'));

do $$ declare f text; begin
  foreach f in array array['admin_catalog_save(text,jsonb)','admin_reports(text)','admin_report_decide(uuid,text,text)','admin_site_list()','admin_site_get(uuid)',
     'admin_site_save(uuid,text,text,text,jsonb,timestamptz)','admin_site_publish(uuid,text,int)','admin_site_settings_set(jsonb)','admin_enquiries(text)','admin_enquiry_set(uuid,text)',
     'report_create(text,text,text,text,uuid,jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop; end $$;
