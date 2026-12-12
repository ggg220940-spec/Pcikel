-- =====================================================================
--  복습 퀴즈실 멀티 · Supabase 초기 설정
--  Supabase 대시보드 → SQL Editor 에 이 파일 전체를 붙여넣고 RUN 하세요.
--  (한 번만 실행하면 됩니다. 다시 실행해도 안전합니다.)
-- =====================================================================

-- 1) 방 -----------------------------------------------------------------
create table if not exists public.quiz_rooms (
  code         text primary key,
  subject      text        not null default 'mix',      -- kh2 | soc | mix
  q_count      int         not null default 10,          -- 5 | 10 | 15
  question_ids jsonb       not null default '[]'::jsonb, -- 뽑힌 문항 id 배열
  status       text        not null default 'waiting',   -- waiting | playing | done
  host_name    text        not null default '',
  host_id      text        not null default '',          -- 방장 기기 id (시작 권한 확인용)
  created_at   timestamptz not null default now()
);

-- 2) 방 참가자 ------------------------------------------------------------
create table if not exists public.quiz_players (
  id             text primary key,                        -- '방코드:기기id'
  room_code      text not null references public.quiz_rooms(code) on delete cascade,
  nickname       text not null default '',
  score          int  not null default 0,
  correct_count  int  not null default 0,
  answered_count int  not null default 0,
  combo          int  not null default 0,
  max_combo      int  not null default 0,
  finished       boolean not null default false,
  updated_at     timestamptz not null default now()
);
create index if not exists quiz_players_room_idx on public.quiz_players (room_code);

-- 3) 누적 랭킹 ------------------------------------------------------------
create table if not exists public.quiz_leaderboard (
  id             text primary key,                        -- 기기 id
  nickname       text not null default '',
  best_score     int  not null default 0,
  total_correct  int  not null default 0,
  total_answered int  not null default 0,
  games_played   int  not null default 0,
  wins           int  not null default 0,
  updated_at     timestamptz not null default now()
);

-- 4) RLS + anon 정책 ------------------------------------------------------
alter table public.quiz_rooms       enable row level security;
alter table public.quiz_players     enable row level security;
alter table public.quiz_leaderboard enable row level security;

-- quiz_rooms
drop policy if exists quiz_rooms_read   on public.quiz_rooms;
drop policy if exists quiz_rooms_insert on public.quiz_rooms;
drop policy if exists quiz_rooms_update on public.quiz_rooms;
drop policy if exists quiz_rooms_delete on public.quiz_rooms;
create policy quiz_rooms_read   on public.quiz_rooms for select to anon, authenticated using (true);
create policy quiz_rooms_insert on public.quiz_rooms for insert to anon, authenticated with check (true);
create policy quiz_rooms_update on public.quiz_rooms for update to anon, authenticated using (true) with check (true);
-- 방 닫기(방장이 나갈 때)를 위해 필요합니다. 필요 없으면 이 한 줄을 지우세요.
create policy quiz_rooms_delete on public.quiz_rooms for delete to anon, authenticated using (true);

-- quiz_players
drop policy if exists quiz_players_read   on public.quiz_players;
drop policy if exists quiz_players_insert on public.quiz_players;
drop policy if exists quiz_players_update on public.quiz_players;
drop policy if exists quiz_players_delete on public.quiz_players;
create policy quiz_players_read   on public.quiz_players for select to anon, authenticated using (true);
create policy quiz_players_insert on public.quiz_players for insert to anon, authenticated with check (true);
create policy quiz_players_update on public.quiz_players for update to anon, authenticated using (true) with check (true);
-- 방 나가기를 위해 필요합니다.
create policy quiz_players_delete on public.quiz_players for delete to anon, authenticated using (true);

-- quiz_leaderboard
drop policy if exists quiz_board_read   on public.quiz_leaderboard;
drop policy if exists quiz_board_insert on public.quiz_leaderboard;
drop policy if exists quiz_board_update on public.quiz_leaderboard;
create policy quiz_board_read   on public.quiz_leaderboard for select to anon, authenticated using (true);
create policy quiz_board_insert on public.quiz_leaderboard for insert to anon, authenticated with check (true);
create policy quiz_board_update on public.quiz_leaderboard for update to anon, authenticated using (true) with check (true);

-- 5) (선택) 오래된 방 정리 -------------------------------------------------
-- 하루 지난 방과 그 참가자 기록을 지웁니다. Supabase → Database → Cron 에서
-- 아래 SQL 을 하루 한 번 돌리면 표가 계속 깨끗하게 유지됩니다.
--
-- delete from public.quiz_rooms where created_at < now() - interval '1 day';
--
-- (quiz_players 는 위의 on delete cascade 로 함께 지워집니다.)
