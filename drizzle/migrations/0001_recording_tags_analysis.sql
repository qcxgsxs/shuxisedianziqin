alter table public.recordings add column if not exists tags text[] not null default '{}';
alter table public.recordings add column if not exists is_ai boolean not null default false;
alter table public.recordings add column if not exists analysis text;
alter table public.recordings add column if not exists events jsonb;
alter table public.recordings add column if not exists bpm integer;
alter table public.recordings add column if not exists time_sig text;
grant update on public.recordings to authenticated;
create policy "own recordings update" on public.recordings for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);