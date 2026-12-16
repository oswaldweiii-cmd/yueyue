-- 月岳 011：好友
-- 原則：
--   1. 加好友要雙方同意：一方用好友碼送出邀請，另一方按同意才成立。
--   2. 只有「互相是好友」才看得到對方的登頂紀錄；看得到的只有山、章別、日期、距離、爬升、時間。
--      軌跡、打卡定位、照片、心得、檔名一律看不到。
--   3. 好友動態延後 3 小時才出現，不會即時公開「誰現在在山上」。
--   4. 所有寫入都走下面的函式，手機不能直接改 friends 表。
-- 可以重複執行。不會刪除任何使用者資料。

-- 1. 好友碼：每個人一組 6 碼（不含容易看錯的 0 O 1 I L） --------------------------------
alter table public.profiles add column if not exists friend_code text;
create unique index if not exists profiles_friend_code on public.profiles (friend_code);

create or replace function public.yy_new_code() returns text
language plpgsql set search_path = '' as $$
declare a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text; i int;
begin
  loop
    c := '';
    for i in 1..6 loop c := c || substr(a, 1 + floor(random() * length(a))::int, 1); end loop;
    exit when not exists (select 1 from public.profiles where friend_code = c);
  end loop;
  return c;
end $$;
revoke execute on function public.yy_new_code() from public, anon, authenticated;

create or replace function public.yy_set_code() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.friend_code is null then new.friend_code := public.yy_new_code(); end if;
  return new;
end $$;
revoke execute on function public.yy_set_code() from public, anon, authenticated;
drop trigger if exists t_profiles_code on public.profiles;
create trigger t_profiles_code before insert on public.profiles for each row execute function public.yy_set_code();
update public.profiles set friend_code = public.yy_new_code() where friend_code is null;
-- 好友碼不能自己改（profiles 只開放改 nickname、is_public，這裡不用另外處理）

-- 2. 好友關係：a 邀請 b；同一對人只會有一筆 ----------------------------------------------
create table if not exists public.friends (
  a uuid not null references auth.users(id) on delete cascade,
  b uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);
create unique index if not exists friends_pair on public.friends (least(a, b), greatest(a, b));
alter table public.friends enable row level security;
drop policy if exists "friends: 只看得到跟自己有關的" on public.friends;
create policy "friends: 只看得到跟自己有關的" on public.friends for select to authenticated using (a = auth.uid() or b = auth.uid());
revoke all on public.friends from public, anon, authenticated;
grant select on public.friends to authenticated;

create or replace function public.yy_is_friend(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friends f where f.status = 'accepted' and ((f.a = x and f.b = y) or (f.a = y and f.b = x)))
$$;
revoke execute on function public.yy_is_friend(uuid, uuid) from public, anon, authenticated;

-- 3. 用好友碼查名字（送出邀請前確認是不是對的人） ---------------------------------------
create or replace function public.yy_friend_peek(code text) returns text
language sql stable security definer set search_path = '' as $$
  select p.nickname from public.profiles p where auth.uid() is not null and p.friend_code = upper(trim(code)) and p.id <> auth.uid()
$$;

-- 4. 送出邀請（對方先邀過我的話，就直接成為好友） -----------------------------------------
create or replace function public.yy_friend_add(code text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); them uuid; f public.friends;
begin
  if me is null then return 'login'; end if;
  select id into them from public.profiles where friend_code = upper(trim(code));
  if them is null then return 'notfound'; end if;
  if them = me then return 'self'; end if;
  select * into f from public.friends where (a = me and b = them) or (a = them and b = me);
  if found then
    if f.status = 'accepted' then return 'already'; end if;
    if f.a = me then return 'sent'; end if;
    update public.friends set status = 'accepted', updated_at = now() where a = them and b = me;
    return 'accepted';
  end if;
  if (select count(*) from public.friends where a = me and status = 'pending' and created_at > now() - interval '1 day') >= 30 then return 'limit'; end if;
  insert into public.friends (a, b) values (me, them);
  return 'sent';
end $$;

-- 5. 回覆邀請：同意或略過 ---------------------------------------------------------------
create or replace function public.yy_friend_answer(other uuid, ok boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then return 'login'; end if;
  if ok then
    update public.friends set status = 'accepted', updated_at = now() where a = other and b = me and status = 'pending';
    return case when found then 'accepted' else 'none' end;
  end if;
  delete from public.friends where a = other and b = me and status = 'pending';
  return 'declined';
end $$;

-- 6. 刪除好友，或收回還沒被同意的邀請 -----------------------------------------------------
create or replace function public.yy_friend_remove(other uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then return 'login'; end if;
  delete from public.friends where (a = me and b = other) or (a = other and b = me);
  return 'removed';
end $$;

-- 7. 好友名單：還沒同意的只看得到名字，同意後才有等級和座數 -----------------------------------
create or replace function public.yy_friends()
returns table (id uuid, nickname text, avatar_url text, status text, incoming boolean,
               level int, xp int, n_bai int, n_xiao int, n_shan int, last_on date, last_key text)
language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as u),
  rel as (
    select case when f.a = me.u then f.b else f.a end as other, f.status, (f.b = me.u and f.status = 'pending') as incoming, f.updated_at
      from public.friends f, me where me.u is not null and (f.a = me.u or f.b = me.u))
  select p.id, p.nickname, p.avatar_url, rel.status, rel.incoming,
         case when rel.status = 'accepted' then p.level end,
         case when rel.status = 'accepted' then p.xp end,
         case when rel.status = 'accepted' then (select count(*)::int from public.climbs c where c.user_id = p.id and c.peak_key ~ '^[0-9]+$') end,
         case when rel.status = 'accepted' then (select count(*)::int from public.climbs c where c.user_id = p.id and c.peak_key ~ '^x') end,
         case when rel.status = 'accepted' then (select count(*)::int from public.climbs c where c.user_id = p.id and c.peak_key ~ '^[so]') end,
         case when rel.status = 'accepted' then (select max(c.climbed_on) from public.climbs c where c.user_id = p.id) end,
         case when rel.status = 'accepted' then (select c.peak_key from public.climbs c where c.user_id = p.id order by c.climbed_on desc nulls last, c.created_at desc limit 1) end
    from rel join public.profiles p on p.id = rel.other
   order by rel.incoming desc, rel.status, p.nickname
$$;

-- 8. 某位好友的登頂紀錄（只有好友看得到；不含軌跡、定位、照片、心得、檔名） ---------------------
create or replace function public.yy_friend_climbs(other uuid)
returns table (peak_key text, verified text, climbed_on date, summit_time text, distance_km numeric, gain_m int, duration_min int, style text)
language sql stable security definer set search_path = '' as $$
  select c.peak_key, c.verified, c.climbed_on, c.summit_time, c.distance_km, c.gain_m, c.duration_min, c.style
    from public.climbs c
   where auth.uid() is not null and public.yy_is_friend(auth.uid(), other) and c.user_id = other
   order by c.climbed_on desc nulls last
$$;

-- 9. 好友動態：好友最近的登頂（延後 3 小時才出現，最多 30 筆） -----------------------------
create or replace function public.yy_friend_feed()
returns table (user_id uuid, nickname text, peak_key text, verified text, climbed_on date)
language sql stable security definer set search_path = '' as $$
  select c.user_id, p.nickname, c.peak_key, c.verified, c.climbed_on
    from public.climbs c join public.profiles p on p.id = c.user_id
   where auth.uid() is not null and c.user_id <> auth.uid() and public.yy_is_friend(auth.uid(), c.user_id)
     and c.created_at < now() - interval '3 hours'
   order by c.climbed_on desc nulls last, c.created_at desc
   limit 30
$$;

do $$ declare f text; begin
  foreach f in array array['yy_friend_peek(text)','yy_friend_add(text)','yy_friend_answer(uuid, boolean)','yy_friend_remove(uuid)','yy_friends()','yy_friend_climbs(uuid)','yy_friend_feed()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

-- 檢查：好友碼都有了、friends 表在
select (select count(*) from public.profiles where friend_code is null) as missing_codes,
       (select count(*) from public.friends) as friend_rows;
