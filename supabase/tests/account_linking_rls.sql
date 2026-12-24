-- Pruebas de aislamiento: familia A, profesor B, ajeno C, profesor tutor T,
-- cuenta sin confirmar E y cuenta D para el límite de ritmo.
-- Se ejecuta como superusuario sobre una base vacía ya migrada. Los RPC se llaman
-- con SET LOCAL ROLE, así que un DEFINER no sirve para saltarse los GRANT.
-- Cada sentencia se confirma sola: SET LOCAL ROLE no se arrastra al bloque siguiente.

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-1111-4111-8111-111111111111', 'marta@example.com', now()),
  ('22222222-2222-4222-8222-222222222222', 'tutor@example.com', now()),
  ('33333333-3333-4333-8333-333333333333', 'ajeno@example.com', now()),
  ('44444444-4444-4444-8444-444444444444', 'limite@example.com', now()),
  ('55555555-5555-4555-8555-555555555555', 'sin-confirmar@example.com', null),
  ('66666666-6666-4666-8666-666666666666', 'profe@example.com', now());

create temp table fixture (
  student uuid, student_b uuid, teacher_student uuid,
  token text, typed text, membership uuid, device uuid, secret text, event_id uuid
);

insert into fixture default values;
grant all on fixture to anon, authenticated;
grant usage on schema extensions to anon, authenticated;
grant execute on all functions in schema extensions to anon, authenticated;

do $$
declare raw bytea := decode(repeat('00', 32), 'hex');
begin
  if octet_length(pm.base32_decode(pm.base32_encode(raw))) <> 32
     or pm.base32_decode(pm.base32_encode(raw)) <> raw then
    raise exception 'base32 no es reversible';
  end if;
  if pm.decode_token(rtrim(translate(encode(raw, 'base64'), '+/', '-_'), '=')) <> raw then
    raise exception 'base64url no es reversible';
  end if;
  if char_length(pm.base32_encode(raw)) <> 52 then
    raise exception 'el código dictado debe tener 52 caracteres';
  end if;
  if pm.base32_encode(decode('000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f', 'hex'))
     <> '000G40R40M30E209185GR38E1W8124GK2GAHC5RR34D1P70X3RFG' then
    raise exception 'base32 no coincide con el código que calcula la tablet';
  end if;
end $$;

-- anon no lee ni escribe tablas, ni llama a los RPC de cuentas.
do $$
begin
  set local role anon;
  begin
    perform 1 from pm.students;
    raise exception 'anon leyó fichas';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.pm_create_student('Luca');
    raise exception 'anon creó una ficha';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from pm.link_tokens;
    raise exception 'anon leyó tokens';
  exception when insufficient_privilege then null;
  end;
end $$;

do $$
declare r jsonb;
begin
  perform set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', true);
  set local role authenticated;
  begin
    perform public.pm_create_account('familia', 'Sin confirmar', 'es');
    raise exception 'una cuenta sin correo confirmado se creó';
  exception when insufficient_privilege then null;
  end;
end $$;

do $$
declare r jsonb;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  r := public.pm_create_account('familia', 'Marta', 'es');
  if r->>'ok' <> 'true' or r->>'kind' <> 'familia' then raise exception 'alta familia: %', r; end if;
  r := public.pm_create_student('Luca');
  if r->>'ok' <> 'true' then raise exception 'alta ficha: %', r; end if;
  update fixture set student = (r->>'student_id')::uuid;
end $$;

do $$
declare r jsonb; own boolean; approve boolean;
begin
  perform set_config('request.jwt.claim.sub', '66666666-6666-4666-8666-666666666666', true);
  set local role authenticated;
  r := public.pm_create_account('profesor', 'Andrés', 'es');
  if r->>'ok' <> 'true' then raise exception 'alta profesor: %', r; end if;
  r := public.pm_create_student('Nuria');
  if r->>'ok' <> 'true' then raise exception 'ficha del profesor: %', r; end if;
  update fixture set teacher_student = (r->>'student_id')::uuid;
end $$;

do $$
declare own boolean; approve boolean;
begin
  select m.is_owner, m.can_approve into own, approve
  from pm.memberships m where m.student_id = (select teacher_student from fixture);
  if own is not true or approve is not true then
    raise exception 'quien crea la ficha tiene que poder aprobar, aunque sea profesorado';
  end if;
end $$;

do $$
declare r jsonb;
begin
  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  set local role authenticated;
  r := public.pm_create_account('profesor', 'Helena', 'es');
  if r->>'ok' <> 'true' then raise exception 'alta B: %', r; end if;
  perform set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
  r := public.pm_create_account('profesional', 'Otto', 'es');
  if r->>'ok' <> 'true' then raise exception 'alta C: %', r; end if;
  perform set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
  r := public.pm_create_account('familia', 'Dana', 'es');
  if r->>'ok' <> 'true' then raise exception 'alta D: %', r; end if;
end $$;

-- C no ve la ficha de A antes de cualquier invitación.
do $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
  set local role authenticated;
  select count(*) into n from pm.students;
  if n <> 0 then raise exception 'un ajeno ve % fichas', n; end if;
  begin
    perform public.pm_create_link_token((select student from fixture), 'profesor');
    raise exception 'un ajeno creó una invitación';
  exception when insufficient_privilege then null;
  end;
end $$;

do $$
declare r jsonb; clear text;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  r := public.pm_create_link_token((select student from fixture), 'profesor');
  if r->>'ok' <> 'true' or position((select display_name from pm.students where id = (select student from fixture)) in r::text) > 0 then
    raise exception 'la invitación no debe devolver el nombre del menor: %', r;
  end if;
  update fixture set token = r->>'token', typed = r->>'typed';
  if (select token from fixture) is null or (select typed from fixture) !~ '^[0-9A-HJKMNP-TV-Z-]{64}$' then
    raise exception 'código dictado inesperado: %', r->>'typed';
  end if;
end $$;

do $$
declare tok text := (select token from fixture);
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'pm' and table_name = 'link_tokens' and column_name in ('token', 'code', 'secret')
  ) then
    raise exception 'la tabla guarda el token en claro';
  end if;
  if not exists (
    select 1 from pm.link_tokens t
    where t.token_hash = extensions.digest(pm.decode_token(tok), 'sha256')
  ) then
    raise exception 'el servidor no guardó el hash del token';
  end if;
  if exists (
    select 1 from pm.link_tokens t
    where encode(t.token_hash, 'hex') like '%' || tok || '%'
       or encode(t.token_hash, 'escape') like '%' || tok || '%'
  ) then
    raise exception 'el token en claro aparece en la tabla';
  end if;
end $$;

-- Un profesional no consume un código de profesorado.
do $$
declare r jsonb;
begin
  perform set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
  set local role authenticated;
  r := public.pm_redeem_link_token((select token from fixture), repeat('C', 40), 'Consulta');
  if r->>'code' <> 'kind' then raise exception 'C canjeó un código de profesorado: %', r; end if;
end $$;

do $$
declare n int;
begin
  select count(*) into n from pm.link_tokens where consumed_at is null;
  if n <> 1 then raise exception 'un canje rechazado consumió el código'; end if;
end $$;

do $$
declare r jsonb; approve boolean;
begin
  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  set local role authenticated;
  r := public.pm_redeem_link_token(lower(replace((select typed from fixture), '0', 'O')), repeat('B', 40), 'Tutora');
  if r->>'ok' <> 'true' or r->>'status' <> 'pending' or r->>'auto' <> 'false' then
    raise exception 'el código dictado no dejó la solicitud pendiente: %', r;
  end if;
  update fixture set membership = (r->>'membership_id')::uuid, device = (r->>'device_id')::uuid;
  select can_approve into approve from pm.memberships where id = (r->>'membership_id')::uuid;
  if approve then raise exception 'una invitación de profesorado no debe poder aprobar por defecto'; end if;
end $$;

do $$
declare r jsonb;
begin
  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  set local role authenticated;
  r := public.pm_redeem_link_token((select token from fixture), repeat('B', 40), 'Otra vez');
  if r->>'code' <> 'consumed' then raise exception 'el código se pudo usar dos veces: %', r; end if;
  if (select count(*) from pm.students) <> 1 then raise exception 'B ve fichas de más'; end if;
  r := public.pm_push_sync_event(
    (select student from fixture), 'agenda', 1, gen_random_uuid(), 1, now(),
    (select device from fixture), encode(extensions.gen_random_bytes(24), 'base64'), null);
  if coalesce(r->>'ok', 'false') = 'true' then raise exception 'una solicitud pendiente pudo escribir: %', r; end if;
end $$;

do $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
  set local role authenticated;
  select count(*) into n from pm.students;
  if n <> 0 then raise exception 'C ve la ficha tras el canje de B'; end if;
  begin
    perform public.pm_approve_membership((select membership from fixture));
    raise exception 'C aprobó una vinculación ajena';
  exception when insufficient_privilege then null;
  end;
end $$;

do $$
declare r jsonb;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  r := public.pm_approve_membership((select membership from fixture));
  if r->>'ok' <> 'true' then raise exception 'A no pudo aprobar: %', r; end if;
  r := public.pm_set_membership_permissions((select membership from fixture), jsonb_build_object('can_write_diary', true));
  if r->>'ok' <> 'true' or (r->'permissions'->>'can_write_diary') <> 'true' then
    raise exception 'no se pudo conceder el cuaderno: %', r;
  end if;
end $$;

do $$
declare r jsonb; eid uuid := gen_random_uuid();
begin
  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  set local role authenticated;
  r := public.pm_push_sync_event(
    (select student from fixture), 'diary', 1, eid, 1, now(),
    (select device from fixture), encode(extensions.gen_random_bytes(24), 'base64'), null);
  if r->>'ok' <> 'true' then raise exception 'B no pudo enviar el cuaderno tras el permiso: %', r; end if;
  r := public.pm_push_sync_event(
    (select student from fixture), 'diary', 1, eid, 1, now(),
    (select device from fixture), encode(extensions.gen_random_bytes(24), 'base64'), null);
  if r->>'duplicate' <> 'true' then raise exception 'el mismo cambio se duplicó: %', r; end if;
  r := public.pm_push_sync_event(
    (select student from fixture), 'diary', 1, gen_random_uuid(), 2, now(),
    (select device from fixture), '{"note":"secreto"}', null);
  if r->>'code' <> 'payload' then raise exception 'se aceptó texto en claro: %', r; end if;
  update fixture set event_id = eid;
end $$;

do $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
  set local role authenticated;
  select count(*) into n from pm.sync_events;
  if n <> 0 then raise exception 'C leyó eventos cifrados'; end if;
end $$;

-- Caducado y segundo dispositivo de la misma cuenta.
do $$
declare r jsonb;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  r := public.pm_create_link_token((select student from fixture), 'profesor');
  if r->>'ok' <> 'true' then raise exception 'segunda invitación: %', r; end if;
  update fixture set token = r->>'token';
end $$;

update pm.link_tokens set expires_at = now() - interval '1 second'
where token_hash = extensions.digest(pm.decode_token((select token from fixture)), 'sha256');

do $$
declare r jsonb;
begin
  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  set local role authenticated;
  r := public.pm_redeem_link_token((select token from fixture), repeat('D', 40), 'Otra tablet');
  if r->>'code' <> 'expired' then raise exception 'un código caducado sirvió: %', r; end if;
end $$;

do $$
declare r jsonb;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  r := public.pm_create_link_token((select student from fixture), 'profesor');
  update fixture set token = r->>'token';
  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  r := public.pm_redeem_link_token((select token from fixture), repeat('E', 40), 'Tablet de casa');
  if r->>'ok' <> 'true' or r->>'auto' <> 'true' or r->>'status' <> 'active' then
    raise exception 'el segundo dispositivo de la misma cuenta pidió otra aprobación: %', r;
  end if;
end $$;

-- Rotación: sin envoltorio no cambia la versión; con envoltorio, la versión vieja deja de aceptarse.
do $$
declare r jsonb; wrap text := encode(extensions.gen_random_bytes(48), 'base64');
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  r := public.pm_rotate_dek((select student from fixture), 2);
  if r->>'code' <> 'wrap' then raise exception 'rotó sin envoltorio: %', r; end if;
  r := public.pm_put_key_wrap((select student from fixture), 2, 'recovery', null, null, wrap);
  if r->>'ok' <> 'true' then raise exception 'envoltorio de recuperación: %', r; end if;
  r := public.pm_rotate_dek((select student from fixture), 2);
  if r->>'dek_version' <> '2' then raise exception 'no rotó: %', r; end if;
  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  r := public.pm_list_key_wraps((select student from fixture));
  if r::text like '%' || wrap || '%' then raise exception 'B pudo leer la recuperación de A'; end if;
  r := public.pm_push_sync_event(
    (select student from fixture), 'diary', 1, gen_random_uuid(), 3, now(),
    (select device from fixture), encode(extensions.gen_random_bytes(24), 'base64'), null);
  if r->>'code' <> 'version' then raise exception 'se aceptó un evento con la clave revocada: %', r; end if;
end $$;

do $$
declare r jsonb; n int;
begin
  perform set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
  set local role authenticated;
  begin
    perform public.pm_put_key_wrap((select student from fixture), 2, 'recovery', null, null, encode(extensions.gen_random_bytes(32), 'base64'));
    raise exception 'C guardó un envoltorio';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  r := public.pm_revoke_membership((select membership from fixture), 'ya no es su tutora');
  if r->>'ok' <> 'true' then raise exception 'A no pudo revocar: %', r; end if;
  r := public.pm_revoke_membership((select id from pm.memberships where account_id = '11111111-1111-4111-8111-111111111111' and student_id = (select student from fixture)), '');
  if r->>'code' <> 'owner' then raise exception 'se pudo revocar al último tutor: %', r; end if;
  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  select count(*) into n from pm.students;
  if n <> 0 then raise exception 'B sigue viendo la ficha tras la revocación'; end if;
  select count(*) into n from pm.sync_events;
  if n <> 0 then raise exception 'B sigue leyendo eventos tras la revocación'; end if;
  r := public.pm_push_sync_event(
    (select student from fixture), 'diary', 2, gen_random_uuid(), 4, now(),
    (select device from fixture), encode(extensions.gen_random_bytes(24), 'base64'), null);
  if coalesce(r->>'ok', 'false') = 'true' then raise exception 'B escribió después de ser revocado: %', r; end if;
end $$;

-- Tablet del alumno: pendiente, aprobación, rechazo tras revocar, y código de un solo uso.
do $$
declare r jsonb;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  r := public.pm_create_student('Lara');
  update fixture set student_b = (r->>'student_id')::uuid;
  r := public.pm_create_link_token((select student_b from fixture), 'dispositivo_alumno');
  if r->>'ok' <> 'true' then raise exception 'token de tablet: %', r; end if;
  update fixture set token = r->>'token';
end $$;

do $$
declare r jsonb;
begin
  set local role anon;
  begin
    r := public.pm_redeem_link_token((select token from fixture), repeat('S', 44), 'Tablet');
    if coalesce(r->>'ok', 'false') = 'true' then raise exception 'el canje de adulto aceptó una tablet: %', r; end if;
  exception when insufficient_privilege then null;
  end;
  r := public.pm_redeem_student_device((select token from fixture), repeat('S', 44), 'Tablet de Lara');
  if r->>'ok' <> 'true' or r->>'status' <> 'pending' or char_length(r->>'device_secret') < 40 then
    raise exception 'la tablet no quedó pendiente: %', r;
  end if;
  update fixture set device = (r->>'device_id')::uuid, secret = r->>'device_secret';
  r := public.pm_redeem_student_device((select token from fixture), repeat('S', 44), 'Otra');
  if r->>'code' <> 'consumed' then raise exception 'el QR de la tablet se reutilizó: %', r; end if;
  r := public.pm_push_sync_event(
    (select student_b from fixture), 'diary', 1, gen_random_uuid(), 1, now(),
    (select device from fixture), encode(extensions.gen_random_bytes(24), 'base64'), (select secret from fixture));
  if coalesce(r->>'ok', 'false') = 'true' then raise exception 'una tablet sin aprobar escribió: %', r; end if;
  r := public.pm_device_status((select device from fixture), 'no-es-el-secreto');
  if r->>'status' <> 'unknown' then raise exception 'un secreto malo reveló el estado: %', r; end if;
end $$;

do $$
declare r jsonb;
begin
  perform set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
  set local role authenticated;
  begin
    perform public.pm_approve_device((select device from fixture));
    raise exception 'C aprobó la tablet';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  r := public.pm_approve_device((select device from fixture));
  if r->>'status' <> 'active' then raise exception 'A no aprobó la tablet: %', r; end if;
end $$;

do $$
declare r jsonb;
begin
  set local role anon;
  r := public.pm_device_status((select device from fixture), (select secret from fixture));
  if r->>'status' <> 'active' then raise exception 'la tablet no vio la aprobación: %', r; end if;
  r := public.pm_push_sync_event(
    (select student_b from fixture), 'diary', 1, gen_random_uuid(), 1, now(),
    (select device from fixture), encode(extensions.gen_random_bytes(24), 'base64'), (select secret from fixture));
  if r->>'ok' <> 'true' then raise exception 'la tablet aprobada no pudo enviar: %', r; end if;
  r := public.pm_pull_sync_events((select student_b from fixture), 0, (select device from fixture), (select secret from fixture), 50);
  if r->>'ok' <> 'true' or jsonb_array_length(r->'events') <> 1 then raise exception 'la tablet no recuperó su cambio: %', r; end if;
end $$;

do $$
declare r jsonb;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  r := public.pm_revoke_device((select device from fixture), 'perdida');
  if r->>'ok' <> 'true' then raise exception 'no se pudo revocar la tablet: %', r; end if;
  set local role anon;
  r := public.pm_push_sync_event(
    (select student_b from fixture), 'diary', 1, gen_random_uuid(), 2, now(),
    (select device from fixture), encode(extensions.gen_random_bytes(24), 'base64'), (select secret from fixture));
  if coalesce(r->>'ok', 'false') = 'true' then raise exception 'la tablet revocada siguió escribiendo: %', r; end if;
end $$;

-- Límite: 10 invitaciones por hora y la undécima se rechaza sin borrar el contador.
do $$
declare r jsonb; i int; sid uuid;
begin
  perform set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
  set local role authenticated;
  r := public.pm_create_student('Uno');
  sid := (r->>'student_id')::uuid;
  for i in 1..10 loop
    r := public.pm_create_link_token(sid, 'familia');
    if r->>'ok' <> 'true' then raise exception 'invitación % rechazada antes de tiempo: %', i, r; end if;
  end loop;
  r := public.pm_create_link_token(sid, 'familia');
  if r->>'code' <> 'rate' then raise exception 'no hubo límite de ritmo: %', r; end if;
  r := public.pm_create_link_token(sid, 'familia');
  if r->>'code' <> 'rate' then raise exception 'el límite se deshizo al rechazar: %', r; end if;
end $$;

-- Un GRANT INSERT posterior sigue sin dejar escribir a otra cuenta.
do $$
declare sid uuid := (select student from fixture);
begin
  grant insert on pm.sync_events to authenticated;
  perform set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
  set local role authenticated;
  begin
    insert into pm.sync_events (student_id, event_id, dek_version, kind, device_seq, payload)
    values (sid, gen_random_uuid(), 2, 'diary', 1, encode(extensions.gen_random_bytes(24), 'base64'));
    raise exception 'C insertó un evento saltándose el RPC';
  exception when insufficient_privilege then null;
  end;
end $$;

revoke insert on pm.sync_events from authenticated;

do $$
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  begin
    perform secret_hash from pm.devices;
    raise exception 'la app puede leer el hash del secreto de un dispositivo';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.pm_purge_deleted_students();
    raise exception 'la app pudo purgar fichas';
  exception when insufficient_privilege then null;
  end;
end $$;

do $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
  set local role authenticated;
  if (public.pm_soft_delete_student((select student_b from fixture)))->>'ok' <> 'true' then
    raise exception 'el tutor no pudo borrar la ficha';
  end if;
  select count(*) into n from pm.students where id = (select student_b from fixture);
  if n <> 0 then raise exception 'la ficha borrada sigue visible'; end if;
end $$;

update pm.students set deleted_at = now() - interval '40 days' where id = (select student_b from fixture);
select public.pm_purge_deleted_students();
do $$
begin
  if exists (select 1 from pm.students where id = (select student_b from fixture)) then
    raise exception 'la purga a 30 días no borró la ficha';
  end if;
end $$;

-- El vínculo v1 no se toca: la tabla antigua no forma parte de esta migración.
do $$
begin
  if to_regclass('public.pictomaru_sync') is not null then
    raise exception 'esta migración no debe crear ni alterar el transporte v1';
  end if;
end $$;
