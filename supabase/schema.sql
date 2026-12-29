-- ============================================================================
-- TWK (Three Wise Kings) — Supabase Schema + Row Level Security (RLS)
-- Execute este script no SQL Editor do seu projeto Supabase.
-- ============================================================================

-- 1. Perfis públicos básicos (permite localizar outro usuário pelo @handle para compartilhar mapas)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Astrólogo',
  handle text unique not null,
  bio text default 'Estudante de Astrologia Tradicional Ocidental',
  avatar_color text default '#d4a853',
  favorite_school text default 'Bonatti / Lilly / Frawley',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Normaliza handle em lowercase com "@"
create index if not exists idx_profiles_handle on public.profiles (lower(handle));

-- 2. Mapas salvos por usuário (privados ao dono)
create table if not exists public.charts (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  chart_input jsonb not null,
  shared_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_charts_user_id on public.charts (user_id);

-- 3. Mapas compartilhados entre usuários online (via @handle)
create table if not exists public.shared_charts (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null references auth.users(id) on delete cascade,
  from_name text not null,
  from_handle text not null,
  to_user_id uuid not null references auth.users(id) on delete cascade,
  message text default '',
  chart_input jsonb not null,
  accepted boolean not null default false,
  shared_at timestamptz not null default now()
);

create index if not exists idx_shared_charts_to on public.shared_charts (to_user_id, shared_at desc);

-- 4. Tabela de Estrelas Fixas e Configurações sincronizadas por usuário
create table if not exists public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  theme text not null default 'dark',
  fixed_stars jsonb not null default '[]'::jsonb,
  custom_parts jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Permissões explícitas de tabela para usuários autenticados (RLS controla cada linha)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.charts to authenticated;
grant select, insert, update, delete on public.shared_charts to authenticated;
grant select, insert, update, delete on public.user_state to authenticated;

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.charts enable row level security;
alter table public.shared_charts enable row level security;
alter table public.user_state enable row level security;

-- PROFILES: qualquer autenticado pode buscar @handle/nome para compartilhar; só o dono altera
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- CHARTS: somente o próprio usuário lê/grava/exclui seus mapas
drop policy if exists "charts_own_all" on public.charts;
create policy "charts_own_all"
  on public.charts for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- SHARED_CHARTS: remetente pode enviar; destinatário (e remetente) podem ver; destinatário aceita/exclui
drop policy if exists "shared_charts_insert_sender" on public.shared_charts;
create policy "shared_charts_insert_sender"
  on public.shared_charts for insert
  to authenticated
  with check (auth.uid() = from_user_id);

drop policy if exists "shared_charts_select_involved" on public.shared_charts;
create policy "shared_charts_select_involved"
  on public.shared_charts for select
  to authenticated
  using (auth.uid() = to_user_id or auth.uid() = from_user_id);

drop policy if exists "shared_charts_update_recipient" on public.shared_charts;
create policy "shared_charts_update_recipient"
  on public.shared_charts for update
  to authenticated
  using (auth.uid() = to_user_id)
  with check (auth.uid() = to_user_id);

drop policy if exists "shared_charts_delete_recipient" on public.shared_charts;
create policy "shared_charts_delete_recipient"
  on public.shared_charts for delete
  to authenticated
  using (auth.uid() = to_user_id or auth.uid() = from_user_id);

-- USER_STATE: somente o próprio usuário acessa suas estrelas fixas e preferências
drop policy if exists "user_state_own_all" on public.user_state;
create policy "user_state_own_all"
  on public.user_state for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================================
-- Trigger automático: cria registro em public.profiles ao cadastrar usuário
-- ============================================================================
create or replace function public.handle_new_twk_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  raw_name text;
  raw_handle text;
begin
  raw_name := coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1), 'Astrólogo');
  raw_handle := coalesce(
    new.raw_user_meta_data->>'handle',
    '@' || regexp_replace(lower(raw_name), '[^a-z0-9]+', '_', 'g') || '_' || substr(new.id::text, 1, 4)
  );
  if left(raw_handle, 1) <> '@' then
    raw_handle := '@' || raw_handle;
  end if;

  insert into public.profiles (id, name, handle)
  values (new.id, raw_name, lower(raw_handle))
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_twk on auth.users;
create trigger on_auth_user_created_twk
  after insert on auth.users
  for each row execute procedure public.handle_new_twk_user();
