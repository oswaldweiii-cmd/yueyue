-- 月岳 003：資安收緊（依 2026-11-29 資安審查）
-- 可以重複執行。不會刪除任何使用者資料。

-- 1. 個人資料：未登入的人讀不到；登入的人也只看得到「公開的人」和自己 -------------------
drop policy if exists "profiles: 公開的人誰都能看，自己也能看" on public.profiles;
drop policy if exists "profiles: 登入的人看得到公開的人和自己" on public.profiles;
create policy "profiles: 登入的人看得到公開的人和自己" on public.profiles
  for select to authenticated using (is_public or id = auth.uid());
revoke select on public.profiles from anon;

-- 2. 個人資料：手機只能改暱稱、公開開關、等級（等級之後改由後台計算）；不能自己建或改其他欄位 ----
drop policy if exists "profiles: 只能建立自己的" on public.profiles;   -- 只由下面的觸發程序建立
revoke insert, update on public.profiles from authenticated;
grant update (nickname, is_public, level, xp) on public.profiles to authenticated;

-- 3. 欄位檢查：暱稱、頭像只收 Google、等級範圍 -----------------------------------------
alter table public.profiles drop constraint if exists profiles_avatar_google;
alter table public.profiles add constraint profiles_avatar_google
  check (avatar_url is null or avatar_url ~ '^https://lh3\.googleusercontent\.com/[^\s"''<>]+$');
alter table public.profiles drop constraint if exists profiles_nick_chars;
alter table public.profiles add constraint profiles_nick_chars
  check (nickname !~ '[<>[:cntrl:]​-‏‪-‮⁠-⁯﻿]');
alter table public.profiles drop constraint if exists profiles_level_range;
alter table public.profiles add constraint profiles_level_range
  check (level between 1 and 99 and xp between 0 and 1000000);

-- 4. 新帳號：暱稱先叫「山友」（不直接用 Google 本名，第一次登入時自己取）；頭像只收 Google 的 ----
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare av text := new.raw_user_meta_data->>'avatar_url';
begin
  if av is null or av !~ '^https://lh3\.googleusercontent\.com/[^\s"''<>]+$' then av := null; end if;
  insert into public.profiles (id, nickname, avatar_url) values (new.id, '山友', av)
  on conflict (id) do nothing;
  return new;
exception when others then
  return new;  -- 個人資料建失敗也不要擋住登入
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 5. 資料大小與格式上限（避免被灌爆免費額度） -------------------------------------------
alter table public.climbs drop constraint if exists climbs_key_fmt;
alter table public.climbs add constraint climbs_key_fmt check (peak_key ~ '^(x|s)?[0-9]{1,3}$');
alter table public.climbs drop constraint if exists climbs_sizes;
alter table public.climbs add constraint climbs_sizes check (
  coalesce(char_length(track),0)  <= 200000 and
  coalesce(char_length(note),0)   <= 4000 and
  coalesce(char_length(source),0) <= 200 and
  coalesce(char_length(style),0)  <= 20 and
  coalesce(char_length(summit_time),0) <= 8 and
  (checkin is null or pg_column_size(checkin) <= 1000));
alter table public.trips drop constraint if exists trips_id_fmt;
alter table public.trips add constraint trips_id_fmt check (id ~ '^[A-Za-z0-9_-]{1,40}$' and pg_column_size(data) <= 65536);
alter table public.gear drop constraint if exists gear_size;
alter table public.gear add constraint gear_size check (pg_column_size(data) <= 524288);

-- 每人最多 300 趟行程
create or replace function public.trips_cap() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.trips where user_id = new.user_id) >= 300 then
    raise exception '行程太多了（最多 300 趟）';
  end if;
  return new;
end $$;
drop trigger if exists t_trips_cap on public.trips;
create trigger t_trips_cap before insert on public.trips for each row execute function public.trips_cap();

-- 6. 「也爬過這座山」：只給登入的人看；不露出 user id；日期只到月 ----------------------------
drop view if exists public.peak_climbers;
create view public.peak_climbers with (security_barrier = true) as
  select c.peak_key, c.verified, date_trunc('month', c.climbed_on)::date as climbed_month,
         p.nickname, p.avatar_url, p.level
  from public.climbs c join public.profiles p on p.id = c.user_id
  where c.verified in ('gps','checkin') and p.is_public;
revoke all on public.peak_climbers from anon, authenticated;
grant select on public.peak_climbers to authenticated;

-- 7. 照片空間：單張 5 MB 以內、只收 JPEG／WebP -------------------------------------------
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/webp']
  where id = 'photos';

-- 8. 收掉預設多給的權限（TRUNCATE／REFERENCES／TRIGGER），未登入的人對資料表什麼都不能做 ------------
revoke truncate, references, trigger on public.profiles, public.climbs, public.trips, public.gear from anon, authenticated;
revoke all on public.climbs, public.trips, public.gear from anon;

-- 檢查：執行完應該看到 anon 對 profiles 沒有任何權限
select table_name, grantee, string_agg(privilege_type, ',' order by privilege_type) from information_schema.role_table_grants
  where table_schema = 'public' and grantee in ('anon','authenticated') group by 1,2 order by 1,2;
