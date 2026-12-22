-- 013 朋友看到的登頂，一律延後 3 小時（名單、朋友頁、山頭頁、動態都一樣）
-- 目的：避免透露某個人現在就在山上。可以重複執行；不會改到任何人的紀錄。

begin;

-- 存進來滿 3 小時才給朋友看；同一座山當天又爬一次（更新舊紀錄）也要等 3 小時
create or replace function public.yy_friend_ready(created timestamptz, updated timestamptz, climbed date) returns boolean
language sql stable set search_path = '' as $$
  select created < now() - interval '3 hours'
     and (climbed is null or climbed < ((now() - interval '3 hours') at time zone 'Asia/Taipei')::date or updated < now() - interval '3 hours')
$$;
revoke execute on function public.yy_friend_ready(timestamptz, timestamptz, date) from public, anon, authenticated;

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
         case when rel.status = 'accepted' then (select count(*)::int from public.climbs c where public.yy_friend_ready(c.created_at, c.updated_at, c.climbed_on) and c.user_id = p.id and c.peak_key ~ '^[0-9]+$') end,
         case when rel.status = 'accepted' then (select count(*)::int from public.climbs c where public.yy_friend_ready(c.created_at, c.updated_at, c.climbed_on) and c.user_id = p.id and c.peak_key ~ '^x') end,
         case when rel.status = 'accepted' then (select count(*)::int from public.climbs c where public.yy_friend_ready(c.created_at, c.updated_at, c.climbed_on) and c.user_id = p.id and c.peak_key ~ '^[so]') end,
         case when rel.status = 'accepted' then (select max(c.climbed_on) from public.climbs c where public.yy_friend_ready(c.created_at, c.updated_at, c.climbed_on) and c.user_id = p.id) end,
         case when rel.status = 'accepted' then (select c.peak_key from public.climbs c where public.yy_friend_ready(c.created_at, c.updated_at, c.climbed_on) and c.user_id = p.id order by c.climbed_on desc nulls last, c.created_at desc limit 1) end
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
     and public.yy_friend_ready(c.created_at, c.updated_at, c.climbed_on)
   order by c.climbed_on desc nulls last
$$;

-- 9. 好友動態：好友最近的登頂（延後 3 小時才出現，最多 30 筆） -----------------------------
create or replace function public.yy_friend_feed()
returns table (user_id uuid, nickname text, peak_key text, verified text, climbed_on date)
language sql stable security definer set search_path = '' as $$
  select c.user_id, p.nickname, c.peak_key, c.verified, c.climbed_on
    from public.climbs c join public.profiles p on p.id = c.user_id
   where auth.uid() is not null and c.user_id <> auth.uid() and public.yy_is_friend(auth.uid(), c.user_id)
     and public.yy_friend_ready(c.created_at, c.updated_at, c.climbed_on)
   order by c.climbed_on desc nulls last, c.created_at desc
   limit 30
$$;

-- 權限維持原樣：只有登入的人能呼叫
revoke execute on function public.yy_friends(), public.yy_friend_climbs(uuid), public.yy_friend_feed() from public, anon;
grant execute on function public.yy_friends(), public.yy_friend_climbs(uuid), public.yy_friend_feed() to authenticated;

commit;

-- 檢查：三個都要是 true
select proname, prosrc like '%yy_friend_ready%' as delayed from pg_proc where proname in ('yy_friends','yy_friend_climbs','yy_friend_feed') order by 1;
