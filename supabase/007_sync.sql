-- 月岳 007：已經有章的紀錄也能更新（照片、備註、其他次數、升章）；壞掉的資料不會讓同步卡住；公開預設關閉
-- 可以重複執行。不會刪除任何使用者資料。

-- 1. 驗證：解析錯誤回傳原因（不再讓整批寫入失敗）；軌跡點太多直接擋（避免拖慢資料庫）；打卡日期不能在未來 ----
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
    if best > 50 then return '軌跡離山頂最近 ' || round(best) || ' 公尺，要在 50 公尺內'; end if;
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

-- 2. 寫入後驗證：原本有章、這次的新證據沒過 → 保留原本的章和證據，只記下原因（章不會因為更新而掉） ------
create or replace function public.yy_after_climb() returns trigger
language plpgsql security definer set search_path = '' as $$
declare why text; r public.climbs;
begin
  if pg_trigger_depth() > 1 then return null; end if;
  if tg_op in ('INSERT','UPDATE') then
    r := new;
    if r.verified = 'pending' and r.claim in ('gps','checkin') then
      why := public.yy_check(r);
      if why is null then
        update public.climbs set verified = r.claim, verify_note = null where id = r.id;
      elsif tg_op = 'UPDATE' and old.verified in ('gps','checkin') and why <> '等照片上傳' then
        update public.climbs set verified = old.verified, claim = old.claim, track = old.track, checkin = old.checkin,
          climbed_on = old.climbed_on, summit_time = old.summit_time, verify_note = why where id = r.id;
      elsif tg_op = 'UPDATE' and old.verified in ('gps','checkin') then
        -- 新的打卡在等照片：先保留原本的章，照片傳上來後會再驗一次
        update public.climbs set verified = old.verified, verify_note = null where id = r.id;
      else
        update public.climbs set verify_note = why where id = r.id and verify_note is distinct from why;
      end if;
    end if;
    perform public.yy_recalc(r.user_id);
  else
    perform public.yy_recalc(old.user_id);
  end if;
  return null;
end $$;
revoke execute on function public.yy_after_climb() from public, anon, authenticated;

-- 3. 軌跡長度上限收緊（App 最多約 1,500 點，約 6 萬字） ---------------------------------------
alter table public.climbs drop constraint if exists climbs_sizes;
alter table public.climbs add constraint climbs_sizes check (
  coalesce(char_length(track),0)  <= 120000 and
  coalesce(char_length(note),0)   <= 4000 and
  coalesce(char_length(source),0) <= 200 and
  coalesce(char_length(style),0)  <= 20 and
  coalesce(char_length(summit_time),0) <= 8 and
  (checkin is null or pg_column_size(checkin) <= 1000)) not valid;

-- 4. 新帳號預設不公開（取暱稱時自己決定要不要讓山友看到） -------------------------------------
alter table public.profiles alter column is_public set default false;

-- 檢查
select column_default from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='is_public';
