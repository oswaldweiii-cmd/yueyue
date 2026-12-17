-- 月岳：AI 檢查行程的使用次數（每人每月上限，由 Edge Function 用伺服器金鑰呼叫）
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  n int not null default 0 check (n >= 0),
  primary key (user_id, month)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- 拿一次額度：還有就 +1 並回傳用了幾次，沒了回傳 -1
create or replace function public.yy_ai_take(p_uid uuid, p_month text, p_lim int)
returns int language plpgsql security definer set search_path = public as $$
declare v int;
begin
  insert into ai_usage(user_id, month, n) values (p_uid, p_month, 1)
  on conflict (user_id, month) do update set n = ai_usage.n + 1 where ai_usage.n < p_lim
  returning n into v;
  return coalesce(v, -1);
end $$;

-- AI 出錯時把剛剛扣的次數還回去
create or replace function public.yy_ai_give(p_uid uuid, p_month text)
returns void language sql security definer set search_path = public as $$
  update ai_usage set n = greatest(0, n - 1) where user_id = p_uid and month = p_month;
$$;

-- 看這個月用了幾次（使用者自己查自己的）
create or replace function public.yy_ai_used()
returns int language sql security definer set search_path = public stable as $$
  select coalesce((select n from ai_usage where user_id = auth.uid() and month = to_char(now() at time zone 'Asia/Taipei', 'YYYY-MM')), 0);
$$;

revoke all on function public.yy_ai_take(uuid, text, int) from public, anon, authenticated;
revoke all on function public.yy_ai_give(uuid, text) from public, anon, authenticated;
grant execute on function public.yy_ai_take(uuid, text, int) to service_role;
grant execute on function public.yy_ai_give(uuid, text) to service_role;
revoke all on function public.yy_ai_used() from public, anon;
grant execute on function public.yy_ai_used() to authenticated;

select 'ai_usage ready' as status;
