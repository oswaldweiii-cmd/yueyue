-- 月岳 008：點數改制（補登拿全額，金章 +50%、銀章 +25%）、金章範圍放寬到 100 公尺、暱稱過濾擋全形與夾空白
-- 可以重複執行。不會刪除任何使用者資料；所有人的點數與等級會重算一次。

-- 1. 金章：軌跡離山頂 100 公尺內（座標本身有誤差、手錶大約每 5 秒才記一點） --------------------
create or replace function public.yy_check(c public.climbs) returns text
language plpgsql stable set search_path = '' as $$
declare
  p public.peaks; pts text[]; f text[]; i int; n int;
  lat double precision; lon double precision; ele double precision; mins double precision; km double precision;
  best double precision := 1e12; bi int := 0; tmax double precision := 0; kmax double precision := 0; timed int := 0;
  j int; dk double precision; dh double precision;
  arr_km double precision[]; arr_min double precision[]; arr_ele double precision[];
  d double precision;
begin
  select * into p from public.peaks where key = c.peak_key;
  if not found then return '找不到這座山'; end if;
  if c.climbed_on is not null and c.climbed_on > (now() at time zone 'Asia/Taipei')::date + 1 then return '日期在未來'; end if;

  if c.claim = 'gps' then
    if c.track is null or c.track = '' then return '沒有軌跡'; end if;
    pts := string_to_array(c.track, ';'); n := coalesce(array_length(pts, 1), 0);
    if n < 10 then return '軌跡點太少'; end if;
    if n > 3000 then return '軌跡點太多'; end if;
    arr_km := array_fill(0::double precision, array[n]); arr_min := arr_km; arr_ele := arr_km;
    begin
      for i in 1..n loop
        f := string_to_array(pts[i], ',');
        lat := f[1]::double precision; lon := f[2]::double precision; ele := coalesce(nullif(f[3],'')::double precision, 0);
        mins := coalesce(nullif(f[4],'')::double precision, 0); km := coalesce(nullif(f[5],'')::double precision, 0);
        arr_km[i] := km; arr_min[i] := mins; arr_ele[i] := ele;
        if mins > 0 then timed := timed + 1; end if;
        if mins > tmax then tmax := mins; end if; if km > kmax then kmax := km; end if;
        d := public.yy_dist(p.lat, p.lon, lat, lon);
        if d < best then best := d; bi := i; end if;
      end loop;
    exception when others then return '軌跡格式錯誤';
    end;
    if best > 100 then return '軌跡離山頂最近 ' || round(best) || ' 公尺，要在 100 公尺內'; end if;
    if timed < n * 0.5 then return '軌跡大部分沒有時間紀錄'; end if;
    if tmax > 0 and kmax / (tmax / 60) > 12 then return '平均時速太快，不像走路'; end if;
    -- 登頂前 3 公里內，任何 0.5 公里以上的路段時速不能超過 20 公里
    for i in reverse bi..1 loop
      exit when arr_km[bi] - arr_km[i] > 3;
      j := i; while j < bi and arr_km[j] - arr_km[i] < 0.5 loop j := j + 1; end loop;
      dk := arr_km[j] - arr_km[i]; dh := (arr_min[j] - arr_min[i]) / 60;
      if dk >= 0.5 and dh > 0 and dk / dh > 20 then return '登頂前有一段速度太快，不像走路'; end if;
    end loop;
    if arr_ele[bi] > 0 and abs(arr_ele[bi] - p.h) > 250 then return '山頂高度跟這座山差太多'; end if;
    return null;

  elsif c.claim = 'checkin' then
    if c.checkin is null or jsonb_typeof(c.checkin) <> 'object' then return '沒有打卡定位'; end if;
    begin
      lat := (c.checkin->>'lat')::double precision; lon := (c.checkin->>'lon')::double precision;
      d := public.yy_dist(p.lat, p.lon, lat, lon);
      if d > 120 then return '打卡位置離山頂 ' || round(d) || ' 公尺，要在 120 公尺內'; end if;
      if coalesce((c.checkin->>'acc')::double precision, 999) > 60 then return '定位誤差太大'; end if;
      if coalesce((c.checkin->>'t')::double precision, 0) > extract(epoch from now()) * 1000 + 600000 then return '打卡時間在未來'; end if;
    exception when others then return '打卡資料格式錯誤';
    end;
    if c.photo_path is null then return '等照片上傳'; end if;
    return null;
  end if;
  return '沒有宣稱章別';
end $$;


-- 2. 點數：補登 1 倍、銀章 1.25 倍、金章 1.5 倍（手機 App 用同一套） -------------------------------
create or replace function public.yy_recalc(uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare x int; lv int := 1; t int[] := array[0,100,250,450,700,1000,1400,1900,2500,3200,4000,5000,6200,7600,9200,11000,13000,15500,18500,22000,26000,30000]; i int;
begin
  select coalesce(round(sum(p.xp * case c.verified when 'gps' then 1.5 when 'checkin' then 1.25 else 1.0 end)), 0)::int into x
    from public.climbs c join public.peaks p on p.key = c.peak_key where c.user_id = uid;
  for i in 1..array_length(t, 1) loop if x >= t[i] then lv := i; end if; end loop;
  update public.profiles set xp = x, level = lv where id = uid and (xp is distinct from x or level is distinct from lv);
end $$;
revoke execute on function public.yy_recalc(uuid) from public, anon, authenticated;
do $$ declare u uuid; begin for u in select id from public.profiles loop perform public.yy_recalc(u); end loop; end $$;

-- 3. 暱稱：先把全形轉半形、轉小寫、拿掉空白與符號再比對（「ａｄｍｉｎ」「官 方」也擋） -----------------
alter table public.profiles drop constraint if exists profiles_nick_clean;
alter table public.profiles add constraint profiles_nick_clean check (
  regexp_replace(lower(normalize(nickname, NFKC)), '[[:space:][:punct:]]', '', 'g')
    !~ '(月岳官方|官方|管理員|客服|admin|幹你|幹妳|操你|肏|靠北|靠杯|雞巴|機掰|屌你|婊|賤人|他媽|你媽|妳媽|強姦|fuck|shit|bitch|cunt|dick|nigg)'
) not valid;

-- 檢查
select nickname, level, xp from public.profiles;
