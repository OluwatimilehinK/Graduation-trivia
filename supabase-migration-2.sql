-- Run this once in the Supabase SQL Editor (paste it all, then click "Run").
-- Safe to run more than once.
--
-- 1. Save each game's questions on the game itself, so every phone shows
--    exactly the questions the host is marking (even if the app is updated
--    in the middle of a game).
alter table games
  add column if not exists questions jsonb;

-- 2. Only accept an answer while its question is open. Late answers (after
--    the host has closed the question for marking) are refused, so they can
--    never be left unmarked and shown as "wrong".
drop policy if exists "public all answers" on answers;
drop policy if exists "read answers" on answers;
drop policy if exists "insert answers while question open" on answers;
drop policy if exists "update answers" on answers;
drop policy if exists "delete answers" on answers;

create policy "read answers" on answers
  for select using (true);

create policy "insert answers while question open" on answers
  for insert with check (
    exists (
      select 1 from games g
      where g.id = answers.game_id
        and g.status = 'question'
        and g.current_question = answers.question_index
    )
  );

-- The host's browser marks answers, so updates stay open (as before).
create policy "update answers" on answers
  for update using (true) with check (true);

create policy "delete answers" on answers
  for delete using (true);
