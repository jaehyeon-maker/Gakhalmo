-- 각할모 · 무언의 몰입방 — Supabase Realtime 스키마 (v0.2 예정)
--
-- 목표: 같은 방 코드(room)를 연 사람들의 "지금 상태"만 조용히 공유한다.
--       대화·채팅 기능은 의도적으로 두지 않는다. (무언의 방)
--
-- 적용: Supabase Dashboard → SQL Editor 에 붙여넣고 실행.
--       그다음 supabase-config.js 의 url / anonKey 를 채운다.

create table if not exists public.gakhalmo_presence (
  id          uuid primary key default gen_random_uuid(),
  room        text        not null,
  nick        text        not null check (char_length(nick) between 1 and 12),
  task        text        not null check (char_length(task) between 1 and 40),
  avatar      text        not null,
  status      text        not null default 'idle'
              check (status in ('idle', 'focus', 'pause', 'done')),
  minutes_left integer    not null default 0,
  updated_at  timestamptz not null default now(),
  created_at  timestamptz not null default now()
);

create index if not exists gakhalmo_presence_room_idx
  on public.gakhalmo_presence (room, updated_at desc);

-- 최근 2분 안에 갱신된 자리만 "접속 중"으로 본다.
create or replace view public.gakhalmo_live_presence as
select *
from public.gakhalmo_presence
where updated_at > now() - interval '2 minutes';

alter table public.gakhalmo_presence enable row level security;

-- 누구나(anon 포함) 자기 방의 자리를 읽고, 자기 자리를 쓸 수 있다.
-- v0.2에서는 기기별 secret 토큰으로 좁힐 예정.
drop policy if exists "read presence in room" on public.gakhalmo_presence;
create policy "read presence in room"
  on public.gakhalmo_presence for select
  using (true);

drop policy if exists "write own presence" on public.gakhalmo_presence;
create policy "write own presence"
  on public.gakhalmo_presence for insert
  with check (char_length(nick) between 1 and 12);

drop policy if exists "update own presence" on public.gakhalmo_presence;
create policy "update own presence"
  on public.gakhalmo_presence for update
  using (true) with check (true);

-- 오래된 자리 청소용 (pg_cron을 켠 경우)
-- select cron.schedule('gakhalmo-cleanup', '*/10 * * * *',
--   $$ delete from public.gakhalmo_presence where updated_at < now() - interval '1 day' $$);
