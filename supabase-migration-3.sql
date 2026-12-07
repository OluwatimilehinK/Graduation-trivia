-- Run this once in the Supabase SQL Editor (paste it all, then click "Run").
-- Safe to run more than once.
--
-- 1. Let the host pause the game. While `paused_at` is set, every screen
--    shows "Paused", the question timer stops and nothing moves on by itself.
alter table games
  add column if not exists paused_at timestamptz;

-- 2. Refuse answers while the game is paused, so nobody can keep answering
--    while everyone else is waiting.
drop policy if exists "insert answers while question open" on answers;

create policy "insert answers while question open" on answers
  for insert with check (
    exists (
      select 1 from games g
      where g.id = answers.game_id
        and g.status = 'question'
        and g.paused_at is null
        and g.current_question = answers.question_index
    )
  );
