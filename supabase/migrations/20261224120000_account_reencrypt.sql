-- PICTOMARU · Reencriptar el historial al rotar la clave
-- Se aplica después de 20261203100000_account_linking.sql.
-- El servidor no descifra: una tablet de confianza sube el mismo evento
-- cifrado otra vez con la versión nueva. Si se llama dos veces, no cambia nada.

begin;

create or replace function public.pm_reencrypt_status(_student uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  cur int;
  stale int;
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if not pm.has_perm(_student, 'can_read') then
    raise exception 'No puedes ver los cambios de esta ficha' using errcode = '42501';
  end if;
  select dek_version into cur from pm.students s where s.id = _student and s.deleted_at is null;
  if cur is null then return pm.err('missing', 'Ficha no encontrada.'); end if;
  select count(*) into stale from pm.sync_events e
    where e.student_id = _student and e.dek_version < cur;
  return jsonb_build_object('ok', true, 'dek_version', cur, 'stale', stale);
end;
$$;

create or replace function public.pm_reencrypt_sync_event(
  _student uuid, _event_id uuid, _from_version int, _to_version int, _payload text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  cur int;
  ev pm.sync_events;
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if not (pm.has_perm(_student, 'can_revoke') or pm.has_perm(_student, 'can_manage_devices')) then
    raise exception 'No puedes reescribir el historial de esta ficha' using errcode = '42501';
  end if;
  if _event_id is null then return pm.err('event', 'Falta el identificador del cambio.'); end if;
  if not pm.ciphertext_ok(_payload) then
    return pm.err('payload', 'El servidor solo acepta el contenido cifrado.');
  end if;
  select dek_version into cur from pm.students s where s.id = _student and s.deleted_at is null for update;
  if cur is null then return pm.err('missing', 'Ficha no encontrada.'); end if;
  if _to_version <> cur then
    return pm.err('version', 'Hay que reescribir con la versión actual de la clave.');
  end if;
  select * into ev from pm.sync_events e
    where e.student_id = _student and e.event_id = _event_id for update;
  if not found then return pm.err('missing', 'Ese cambio no está en el historial.'); end if;
  -- Ya estaba en la versión nueva: no se pisa el cifrado (cada sellado usa un IV distinto).
  if ev.dek_version = cur then
    return jsonb_build_object('ok', true, 'id', ev.id, 'dek_version', ev.dek_version, 'duplicate', true);
  end if;
  if ev.dek_version <> _from_version or _from_version >= cur then
    return pm.err('version', 'Ese cambio no está en la versión anterior de la clave.');
  end if;
  update pm.sync_events
    set payload = _payload, dek_version = cur
    where id = ev.id;
  perform pm.audit(_student, 'sync_reencrypt', jsonb_build_object('event', _event_id, 'from', _from_version, 'to', cur));
  return jsonb_build_object('ok', true, 'id', ev.id, 'dek_version', cur, 'duplicate', false);
end;
$$;

revoke all on function public.pm_reencrypt_status(uuid) from public, anon, authenticated;
revoke all on function public.pm_reencrypt_sync_event(uuid, uuid, int, int, text) from public, anon, authenticated;
grant execute on function public.pm_reencrypt_status(uuid) to authenticated;
grant execute on function public.pm_reencrypt_sync_event(uuid, uuid, int, int, text) to authenticated;

comment on function public.pm_reencrypt_sync_event(uuid, uuid, int, int, text) is
  'Reescribe un evento ya cifrado con la versión actual de la clave. Idempotente.';

commit;
