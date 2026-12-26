-- Esquema inicial. Ejecutar en Supabase SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.sessions (
 id uuid primary key default gen_random_uuid(),
 code text unique not null,
 host_name text not null,
 active boolean not null default true,
 created_at timestamptz not null default now()
);
alter table public.sessions enable row level security;
-- MVP de pruebas: lectura de sesiones activas y creación desde navegador.
-- Antes de producción, reemplazar estas políticas por membresías verificadas.
create policy "sessions read active" on public.sessions for select using (active = true);
create policy "sessions create" on public.sessions for insert with check (true);
alter publication supabase_realtime add table public.sessions;
