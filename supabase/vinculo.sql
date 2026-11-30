-- PICTOMARU · Vínculo casa-cole. Ejecuta este archivo en Supabase → SQL Editor (una sola vez).
-- El servidor solo guarda mensajes cifrados en la tablet (AES-GCM). No ve nombres, notas ni fotos.
create table if not exists public.pictomaru_sync (
  id bigserial primary key,
  channel text not null check (channel ~ '^[0-9a-f]{64}$'),
  sender text not null check (length(sender) <= 40),
  payload text not null check (length(payload) <= 3500000),
  created_at timestamptz not null default now()
);
create index if not exists pictomaru_sync_channel_id on public.pictomaru_sync (channel, id);
alter table public.pictomaru_sync enable row level security;

-- Cada petición debe indicar su canal en la cabecera x-pictomaru-channel: así nadie puede listar los canales de otros.
create or replace function public.pictomaru_channel() returns text language sql stable as $$
  select coalesce((current_setting('request.headers', true)::json ->> 'x-pictomaru-channel'), '')
$$;
drop policy if exists "leer mi canal" on public.pictomaru_sync;
create policy "leer mi canal" on public.pictomaru_sync for select to anon using (channel = public.pictomaru_channel());
drop policy if exists "escribir en mi canal" on public.pictomaru_sync;
create policy "escribir en mi canal" on public.pictomaru_sync for insert to anon with check (channel = public.pictomaru_channel());
-- Sin políticas de update ni delete: nadie puede borrar ni cambiar mensajes desde la app.
grant select, insert on public.pictomaru_sync to anon;
grant usage, select on sequence public.pictomaru_sync_id_seq to anon;

-- Limpieza: borra los mensajes de más de 90 días (las tablets ya los tienen). Requiere la extensión pg_cron
-- (Database → Extensions → pg_cron). Si no la activas, no pasa nada: solo ocupa más espacio.
-- select cron.schedule('pictomaru-limpieza', '0 3 * * *', $$delete from public.pictomaru_sync where created_at < now() - interval '90 days'$$);
