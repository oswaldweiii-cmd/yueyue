-- 月岳 009：多裝置防呆（舊裝置不能把雲端的章洗掉）、紀錄不能換山、只能記真的山
-- 可以重複執行。不會刪除任何使用者資料。

-- 1. 寫入前檢查 ---------------------------------------------------------------------------
--   * 雲端已經是金章／銀章，手機卻傳「補登」來：通常是舊裝置還沒拿到新資料。
--     保留原本的章和證據（軌跡、打卡、日期），只收新的備註、照片和其他次數；改成待驗證，寫入後會用原證據再驗一次。
--     真的要把章拿掉（刪掉最好的那一次），App 會先刪掉整列再重建，不會走到這裡。
--   * 一筆紀錄不能改成別座山（避免把金章搬到別座山）。
create or replace function public.yy_guard_climb() returns trigger
language plpgsql set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 then return new; end if;  -- 驗章觸發器自己的更新不檢查
  if new.peak_key is distinct from old.peak_key then
    raise exception '紀錄不能改成別座山';
  end if;
  if old.verified in ('gps','checkin') and new.verified = 'self' then
    new.verified := 'pending';
    new.claim := old.verified;
    new.track := old.track;
    new.checkin := old.checkin;
    new.climbed_on := old.climbed_on;
    new.summit_time := old.summit_time;
    new.photo_path := coalesce(new.photo_path, old.photo_path);
    new.thumb_path := coalesce(new.thumb_path, old.thumb_path);
  end if;
  return new;
end $$;
drop trigger if exists t_climbs_guard on public.climbs;
create trigger t_climbs_guard before update on public.climbs for each row execute function public.yy_guard_climb();
revoke execute on function public.yy_guard_climb() from public, anon, authenticated;

-- 2. 只能記資料庫裡有的山（避免寫入不存在的山把空間灌爆） -----------------------------------
alter table public.climbs drop constraint if exists climbs_peak_fk;
alter table public.climbs add constraint climbs_peak_fk foreign key (peak_key) references public.peaks(key) not valid;

-- 檢查
select tgname from pg_trigger where tgrelid = 'public.climbs'::regclass and not tgisinternal order by tgname;
