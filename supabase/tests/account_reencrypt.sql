-- Reencriptar el historial: aislamiento, versión y repetición.
-- Usa las mismas cuentas que account_linking_rls.sql.

do $$
declare
  r jsonb; sid uuid; dev uuid; eid uuid := gen_random_uuid();
  old_payload text := encode(extensions.gen_random_bytes(24), 'base64');
  new_payload text := encode(extensions.gen_random_bytes(32), 'base64');
  wrap text := encode(extensions.gen_random_bytes(48), 'base64');
  ver int; stored text; stale int;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  r := public.pm_create_student('Reescritura');
  if r->>'ok' <> 'true' then raise exception 'ficha de reescritura: %', r; end if;
  sid := (r->>'student_id')::uuid;
  r := public.pm_register_device(sid, repeat('R', 40), 'Tablet de reescritura');
  if r->>'ok' <> 'true' then raise exception 'dispositivo de reescritura: %', r; end if;
  dev := (r->>'device_id')::uuid;
  r := public.pm_push_sync_event(sid, 'diary', 1, eid, 1, now(), dev, old_payload, null);
  if r->>'ok' <> 'true' then raise exception 'no se pudo guardar el historial inicial: %', r; end if;

  r := public.pm_reencrypt_sync_event(sid, eid, 1, 2, new_payload);
  if r->>'code' <> 'version' then raise exception 'se reescribió antes de rotar: %', r; end if;

  r := public.pm_put_key_wrap(sid, 2, 'recovery', null, null, wrap);
  if r->>'ok' <> 'true' then raise exception 'envoltorio para rotar: %', r; end if;
  r := public.pm_rotate_dek(sid, 2);
  if r->>'dek_version' <> '2' then raise exception 'no rotó para reescribir: %', r; end if;

  r := public.pm_reencrypt_status(sid);
  if r->>'ok' <> 'true' or (r->>'stale')::int < 1 then raise exception 'el historial antiguo no aparece pendiente: %', r; end if;

  r := public.pm_reencrypt_sync_event(sid, eid, 1, 2, '{"note":"claro"}');
  if r->>'code' <> 'payload' then raise exception 'se aceptó texto en claro al reescribir: %', r; end if;

  perform set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
  begin
    perform public.pm_reencrypt_sync_event(sid, eid, 1, 2, new_payload);
    raise exception 'un ajeno reescribió el historial';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.pm_reencrypt_status(sid);
    raise exception 'un ajeno vio el estado del historial';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  r := public.pm_reencrypt_sync_event(sid, eid, 1, 2, new_payload);
  if r->>'ok' <> 'true' or r->>'duplicate' <> 'false' or r->>'dek_version' <> '2' then
    raise exception 'no se reescribió el historial: %', r;
  end if;
  r := public.pm_reencrypt_sync_event(sid, eid, 1, 2, encode(extensions.gen_random_bytes(32), 'base64'));
  if r->>'ok' <> 'true' or r->>'duplicate' <> 'true' then
    raise exception 'repetir la reescritura no fue idempotente: %', r;
  end if;

  reset role;
  select dek_version, payload into ver, stored from pm.sync_events where student_id = sid and event_id = eid;
  if ver <> 2 or stored <> new_payload then
    raise exception 'el historial no quedó con la versión nueva';
  end if;
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  r := public.pm_reencrypt_status(sid);
  stale := (r->>'stale')::int;
  if stale <> 0 then raise exception 'siguen quedando eventos antiguos: %', r; end if;
end $$;

do $$
begin
  set local role anon;
  begin
    perform public.pm_reencrypt_sync_event(
      '11111111-1111-4111-8111-111111111111', gen_random_uuid(), 1, 2, encode(extensions.gen_random_bytes(24), 'base64'));
    raise exception 'anon reescribió el historial';
  exception when insufficient_privilege then null;
  end;
end $$;
