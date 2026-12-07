-- Paste this entire file into the Supabase SQL Editor and click "Run".
-- It creates the three tables, opens permissive access (fine for a one-off
-- event), and enables Realtime so live updates work.

create table if not exists games (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  status text not null default 'lobby',
  current_question int not null default -1,
  question_started_at timestamptz,
  -- This game's questions, saved when it starts (see supabase-migration-2.sql).
  questions jsonb,
  created_at timestamptz not null default now()
);

create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games(id) on delete cascade,
  name text not null,
  score int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists answers (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games(id) on delete cascade,
  player_id uuid not null references players(id) on delete cascade,
  question_index int not null,
  answer_index int not null,
  is_correct boolean not null,
  points int not null default 0,
  created_at timestamptz not null default now(),
  unique (player_id, question_index)
);

-- Enable Row Level Security but allow anonymous full access (one-off event).
alter table games enable row level security;
alter table players enable row level security;
alter table answers enable row level security;

drop policy if exists "public all games" on games;
drop policy if exists "public all players" on players;
drop policy if exists "public all answers" on answers;
drop policy if exists "read answers" on answers;
drop policy if exists "insert answers while question open" on answers;
drop policy if exists "update answers" on answers;
drop policy if exists "delete answers" on answers;

create policy "public all games" on games for all using (true) with check (true);
create policy "public all players" on players for all using (true) with check (true);
-- Answers: anyone can read and the host marks them, but a new answer is only
-- accepted while its question is open (late answers are refused).
create policy "read answers" on answers for select using (true);
create policy "insert answers while question open" on answers for insert with check (
  exists (
    select 1 from games g
    where g.id = answers.game_id
      and g.status = 'question'
      and g.current_question = answers.question_index
  )
);
create policy "update answers" on answers for update using (true) with check (true);
create policy "delete answers" on answers for delete using (true);

-- Enable Realtime broadcasts on these tables.
alter publication supabase_realtime add table games;
alter publication supabase_realtime add table players;
alter publication supabase_realtime add table answers;
