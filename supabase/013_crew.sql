-- 月岳 013：好友一起排行程
-- 原則：
--   1. 只能邀請已經互相是好友的人；對方同意才會加入，不同意什麼都不會多。
--   2. 同一趟只有一份「日期、山、路線、出發時間」，隊員都能改；準備清單、筆記、裝備還是各自的，不會上傳到這裡。
--   3. 還沒同意的人只看得到日期、山和誰邀的。
--   4. 用版本號擋掉互相覆蓋：拿舊版來存會被退回，先看到新的再改。
--   5. 手機不能直接讀寫這兩張表，全部走下面的函式。
-- 可以重複執行。不會刪除任何使用者資料。

create table if not exists public.crew_trips (
  id text primary key check (id ~ '^[a-z0-9]{16,24}$'),
  owner uuid not null references auth.users(id) on delete cascade,
  core jsonb not null,
  rev int not null default 1,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.crew_members (
  cid text not null references public.crew_trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (cid, user_id)
);
create index if not exists crew_members_user on public.crew_members (user_id);
create index if not exists crew_trips_owner on public.crew_trips (owner);
alter table public.crew_trips enable row level security;
alter table public.crew_members enable row level security;
revoke all on public.crew_trips, public.crew_members from public, anon, authenticated;

-- 內容檢查：格式對、不會太大（手機讀回來還會再清一次） ------------------------------------
create or replace function public.yy_crew_ok(core jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if core is null or jsonb_typeof(core) <> 'object' or pg_column_size(core) > 65536 then return false; end if;
  if coalesce(core->>'start', '') !~ '^\d{4}-\d{2}-\d{2}$' or coalesce(core->>'end', '') !~ '^\d{4}-\d{2}-\d{2}$' then return false; end if;
  if (core->>'end')::date < (core->>'start')::date or (core->>'end')::date > (core->>'start')::date + 60 then return false; end if;
  if jsonb_typeof(core->'ranks') is distinct from 'array' or jsonb_array_length(core->'ranks') > 30 then return false; end if;
  return true;
exception when others then return false;
end $$;
revoke execute on function public.yy_crew_ok(jsonb) from public, anon, authenticated;

create or replace function public.yy_crew_in(c text, u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.crew_members m where m.cid = c and m.user_id = u and m.status = 'accepted')
$$;
revoke execute on function public.yy_crew_in(text, uuid) from public, anon, authenticated;

-- 1. 把自己的行程變成可以邀人的（編號由手機產生，網路斷掉重送也不會多一份） ---------------------
create or replace function public.yy_crew_start(c text, data jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then return 'login'; end if;
  if c is null or c !~ '^[a-z0-9]{16,24}$' or not public.yy_crew_ok(data) then return 'bad'; end if;
  if exists (select 1 from public.crew_trips where id = c) then
    return case when public.yy_crew_in(c, me) then 'ok' else 'bad' end;
  end if;
  if (select count(*) from public.crew_trips where owner = me) >= 200 then return 'limit'; end if;
  insert into public.crew_trips (id, owner, core, updated_by) values (c, me, data, me);
  insert into public.crew_members (cid, user_id, status, invited_by) values (c, me, 'accepted', me);
  return 'ok';
end $$;

-- 2. 邀好友 -------------------------------------------------------------------------------
create or replace function public.yy_crew_invite(c text, other uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); s text;
begin
  if me is null then return 'login'; end if;
  if not public.yy_crew_in(c, me) then return 'notin'; end if;
  if not public.yy_is_friend(me, other) then return 'notfriend'; end if;
  perform 1 from public.crew_trips where id = c for update; -- 同時邀人也不會超過上限
  select status into s from public.crew_members where cid = c and user_id = other;
  if found then return case when s = 'accepted' then 'already' else 'sent' end; end if;
  if (select count(*) from public.crew_members where cid = c) >= 12 then return 'full'; end if;
  if (select count(*) from public.crew_members where invited_by = me and user_id <> me and created_at > now() - interval '1 day') >= 60 then return 'limit'; end if;
  insert into public.crew_members (cid, user_id, invited_by) values (c, other, me);
  return 'sent';
end $$;

-- 3. 回覆邀請 -----------------------------------------------------------------------------
create or replace function public.yy_crew_answer(c text, ok boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then return 'login'; end if;
  if ok then
    update public.crew_members set status = 'accepted' where cid = c and user_id = me and status = 'pending';
    return case when found or public.yy_crew_in(c, me) then 'accepted' else 'none' end;
  end if;
  delete from public.crew_members where cid = c and user_id = me and status = 'pending';
  return 'declined';
end $$;

-- 4. 退出（自己），或由發起人移除別人、邀請的人收回邀請。發起人退出就交給最早加入的人，沒人了就收掉 ------
create or replace function public.yy_crew_leave(c text, who uuid default null) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); them uuid := coalesce(who, auth.uid()); own uuid; nx uuid;
begin
  if me is null then return 'login'; end if;
  select owner into own from public.crew_trips where id = c for update;
  if not found then return 'left'; end if;
  if them <> me and own <> me and not (public.yy_crew_in(c, me) and exists (
    select 1 from public.crew_members where cid = c and user_id = them and status = 'pending' and invited_by = me)) then return 'no'; end if;
  delete from public.crew_members where cid = c and user_id = them;
  if them = own then
    select user_id into nx from public.crew_members where cid = c and status = 'accepted' order by created_at, user_id limit 1;
    if nx is null then delete from public.crew_trips where id = c;
    else update public.crew_trips set owner = nx where id = c; end if;
  end if;
  return 'left';
end $$;

-- 5. 改行程：版本對得上才存，對不上回傳最新的那份 --------------------------------------------
create or replace function public.yy_crew_save(c text, data jsonb, base int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); r public.crew_trips;
begin
  if me is null or not public.yy_crew_in(c, me) then return jsonb_build_object('s', 'notin'); end if;
  if not public.yy_crew_ok(data) then return jsonb_build_object('s', 'bad'); end if;
  update public.crew_trips set core = data, rev = rev + 1, updated_by = me, updated_at = now() where id = c and rev = base returning * into r;
  if found then return jsonb_build_object('s', 'ok', 'rev', r.rev); end if;
  select * into r from public.crew_trips where id = c;
  return jsonb_build_object('s', 'old', 'rev', r.rev, 'core', r.core);
end $$;

-- 6. 我的同行行程（還沒同意的只給日期和山）；結束超過 30 天的不再列出 ---------------------------
create or replace function public.yy_crew_sync()
returns table (id text, status text, core jsonb, rev int, mine boolean, by_name text, by_me boolean, from_name text, crew jsonb)
language sql stable security definer set search_path = '' as $$
  select t.id, m.status,
         case when m.status = 'accepted' then t.core
              else jsonb_build_object('start', t.core->'start', 'end', t.core->'end', 'ranks', t.core->'ranks') end,
         t.rev, t.owner = auth.uid(),
         case when m.status = 'accepted' then (select p.nickname from public.profiles p where p.id = t.updated_by) end,
         t.updated_by = auth.uid(),
         (select p.nickname from public.profiles p where p.id = m.invited_by),
         case when m.status = 'accepted' then (
           select jsonb_agg(jsonb_build_object('id', x.user_id, 'n', p.nickname, 's', x.status, 'o', x.user_id = t.owner, 'i', x.invited_by = auth.uid()) order by x.created_at, x.user_id)
             from public.crew_members x join public.profiles p on p.id = x.user_id where x.cid = t.id) end
    from public.crew_members m join public.crew_trips t on t.id = m.cid
   where m.user_id = auth.uid() and (t.core->>'end')::date >= current_date - 30
   order by t.core->>'start'
$$;

do $$ declare f text; begin
  foreach f in array array['yy_crew_start(text, jsonb)','yy_crew_invite(text, uuid)','yy_crew_answer(text, boolean)','yy_crew_leave(text, uuid)','yy_crew_save(text, jsonb, int)','yy_crew_sync()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

-- 檢查：兩張表都在、手機不能直接讀
select (select count(*) from public.crew_trips) as crew_trips,
       has_table_privilege('authenticated', 'public.crew_trips', 'select') as should_be_false;
