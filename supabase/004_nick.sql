-- 月岳 004：暱稱不能冒充官方、不能有髒話（手機上也會先擋，這裡是最後一道）
alter table public.profiles drop constraint if exists profiles_nick_clean;
alter table public.profiles add constraint profiles_nick_clean check (
  nickname !~* '(月岳官方|官方|管理員|客服|admin|幹你|幹妳|操你|肏|靠北|靠杯|雞巴|機掰|屌你|婊|賤人|他媽|你媽|妳媽|強姦|fuck|shit|bitch|cunt|dick|nigg)'
);
