create type public.app_role as enum ('admin','user');
create table public.user_roles (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade not null, role app_role not null, unique(user_id, role));
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "read own roles" on public.user_roles for select to authenticated using (auth.uid() = user_id);
create or replace function public.has_role(_user_id uuid, _role app_role) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.user_roles where user_id=_user_id and role=_role) $$;

create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, username text not null unique, created_at timestamptz not null default now());
grant select on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile" on public.profiles for select to authenticated using (auth.uid() = id or public.has_role(auth.uid(),'admin'));

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, username) values (new.id, coalesce(new.raw_user_meta_data->>'username', split_part(new.email,'@',1))) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.recordings (id uuid primary key default gen_random_uuid(), user_id uuid not null, title text not null, instrument text not null, storage_path text not null, duration_ms integer not null default 0, created_at timestamptz not null default now());
grant select, insert, delete on public.recordings to authenticated;
grant all on public.recordings to service_role;
alter table public.recordings enable row level security;
create policy "own recordings select" on public.recordings for select to authenticated using (auth.uid() = user_id);
create policy "own recordings insert" on public.recordings for insert to authenticated with check (auth.uid() = user_id);
create policy "own recordings delete" on public.recordings for delete to authenticated using (auth.uid() = user_id);

create table public.password_reset_tokens (token text primary key, user_id uuid not null, expires_at timestamptz not null, used boolean not null default false, created_at timestamptz not null default now());
grant all on public.password_reset_tokens to service_role;
alter table public.password_reset_tokens enable row level security;

create policy "rec storage select" on storage.objects for select to authenticated using (bucket_id='recordings' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "rec storage insert" on storage.objects for insert to authenticated with check (bucket_id='recordings' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "rec storage delete" on storage.objects for delete to authenticated using (bucket_id='recordings' and (storage.foldername(name))[1] = auth.uid()::text);