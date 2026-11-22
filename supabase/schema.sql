-- PICTOMARU Amigos: esquema inicial. Ejecutar manualmente en un proyecto Supabase dedicado.
-- No contiene credenciales ni habilita acceso público.
create extension if not exists pgcrypto;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (char_length(display_name) between 1 and 60),
 created_at timestamptz not null default now()
);
create table if not exists public.contact_requests (
 id uuid primary key default gen_random_uuid(),
 sender_id uuid not null references public.profiles(id) on delete cascade,
 recipient_id uuid not null references public.profiles(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','accepted','rejected')),
 created_at timestamptz not null default now(),
 check(sender_id <> recipient_id),
 unique(sender_id,recipient_id)
);
create table if not exists public.blocks (
 blocker_id uuid not null references public.profiles(id) on delete cascade,
 blocked_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(blocker_id,blocked_id),
 check(blocker_id <> blocked_id)
);
create table if not exists public.messages (
 id uuid primary key default gen_random_uuid(),
 sender_id uuid not null references public.profiles(id) on delete cascade,
 recipient_id uuid not null references public.profiles(id) on delete cascade,
 body text not null check(char_length(body) between 1 and 1000),
 created_at timestamptz not null default now(),
 check(sender_id <> recipient_id)
);
create index if not exists messages_conversation_idx on public.messages(sender_id,recipient_id,created_at desc);
create index if not exists requests_recipient_idx on public.contact_requests(recipient_id,status);
alter table public.profiles enable row level security;
alter table public.contact_requests enable row level security;
alter table public.blocks enable row level security;
alter table public.messages enable row level security;
-- No se permite enumerar perfiles. Solo el propio usuario puede leer o editar el suyo.
create policy "read own profile" on public.profiles for select to authenticated using(id=auth.uid());
create policy "create own profile" on public.profiles for insert to authenticated with check(id=auth.uid());
create policy "update own profile" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
-- Las solicitudes requieren ID de destinatario conocido de antemano: no hay directorio público.
create policy "read involved requests" on public.contact_requests for select to authenticated using(sender_id=auth.uid() or recipient_id=auth.uid());
create policy "send request" on public.contact_requests for insert to authenticated with check(
 sender_id=auth.uid() and status='pending' and not exists(
 select 1 from public.blocks b where
 (b.blocker_id=recipient_id and b.blocked_id=auth.uid()) or
 (b.blocker_id=auth.uid() and b.blocked_id=recipient_id)
 )
);
-- Solo el receptor puede aceptar o rechazar; se restringe mediante función SECURITY DEFINER más abajo.
create policy "read own blocks" on public.blocks for select to authenticated using(blocker_id=auth.uid());
create policy "create own block" on public.blocks for insert to authenticated with check(blocker_id=auth.uid());
create policy "delete own block" on public.blocks for delete to authenticated using(blocker_id=auth.uid());
-- Las políticas de mensajes comprueban una relación aceptada y ausencia de bloqueos.
create or replace function public.can_message(a uuid,b uuid) returns boolean language sql stable security definer set search_path='' as $$
 select a<>b and exists(
 select 1 from public.contact_requests r
 where r.status='accepted' and
 ((r.sender_id=a and r.recipient_id=b) or (r.sender_id=b and r.recipient_id=a))
 ) and not exists(
 select 1 from public.blocks x where
 (x.blocker_id=a and x.blocked_id=b) or (x.blocker_id=b and x.blocked_id=a)
 );
$$;
revoke all on function public.can_message(uuid,uuid) from public;
grant execute on function public.can_message(uuid,uuid) to authenticated;
create policy "read authorized messages" on public.messages for select to authenticated using(
 (sender_id=auth.uid() or recipient_id=auth.uid()) and public.can_message(sender_id,recipient_id)
);
create policy "send authorized messages" on public.messages for insert to authenticated with check(
 sender_id=auth.uid() and public.can_message(sender_id,recipient_id)
);
-- Solo el destinatario puede cambiar el estado de una solicitud, sin cambiar sus participantes.
create or replace function public.respond_to_request(request_id uuid, accept_request boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.contact_requests r
 set status=case when accept_request then 'accepted' else 'rejected' end
 where r.id=request_id and r.recipient_id=auth.uid() and r.status='pending'
 and not exists (
 select 1 from public.blocks b where
 (b.blocker_id=r.sender_id and b.blocked_id=r.recipient_id) or
 (b.blocker_id=r.recipient_id and b.blocked_id=r.sender_id)
 );
 if not found then raise exception 'Solicitud no disponible'; end if;
end;
$$;
revoke all on function public.respond_to_request(uuid,boolean) from public;
grant execute on function public.respond_to_request(uuid,boolean) to authenticated;
-- Antes de producción: políticas de tutela/consentimiento, controles anti-spam,
-- rate limiting, auditoría, eliminación de datos, pruebas RLS y revisión legal.
