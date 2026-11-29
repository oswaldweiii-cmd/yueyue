-- 月岳 006：同一座山可以爬很多次
-- 每座山仍然只有一列（章取最好的那一次，點數只算一次）；其他次放在 history（最多 30 次，不含軌跡與照片檔）
-- 可以重複執行。不會刪除任何使用者資料。
alter table public.climbs add column if not exists history jsonb;
alter table public.climbs drop constraint if exists climbs_history_size;
alter table public.climbs add constraint climbs_history_size check (
  history is null or (jsonb_typeof(history) = 'array' and jsonb_array_length(history) <= 30 and pg_column_size(history) <= 65536));

-- 檢查
select column_name, data_type from information_schema.columns where table_schema='public' and table_name='climbs' and column_name='history';
