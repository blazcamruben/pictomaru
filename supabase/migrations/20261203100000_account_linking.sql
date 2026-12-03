-- PICTOMARU · Cuentas personales vinculadas
-- Migración para un proyecto Supabase NUEVO y dedicado, en la Unión Europea.
-- No aplica el transporte v1 (supabase/vinculo.sql): ese archivo sigue existiendo
-- hasta que cada ficha migre. No hay claves en este archivo.
--
-- Correcciones respecto al borrador de diseño:
--   * Tablas en el esquema privado `pm` (no exponerlo en la Data API).
--   * Las funciones SECURITY DEFINER revocan EXECUTE a PUBLIC; `anon` solo puede
--     llamar a los cuatro RPC de la tablet del alumno, y solo con un secreto de 256 bits.
--   * El límite de ritmo se confirma aunque el canje falle: el RPC devuelve error
--     sin lanzar excepción, para que Postgres no deshaga el contador.
--   * Quien crea la ficha es tutor (`is_owner`) con todos los permisos. Una invitación
--     de familia no recibe aprobar/revocar/dispositivos hasta que un tutor lo conceda.
--   * El token se guarda solo como SHA-256. Hace falta el valor en claro (QR o código
--     dictado) para canjearlo. Caduca a los 5 minutos y un segundo canje falla.
--   * La tablet del alumno queda pendiente hasta que un tutor la aprueba, salvo que
--     el propio tutor la canjee con su sesión.
--   * Revocar corta el acceso. Los eventos nuevos solo se aceptan con la versión
--     actual de la DEK; rotar exige un envoltorio ya subido para esa versión.
--   * El servidor rechaza cargas que parecen texto o fotos en claro.

begin;

create schema if not exists pm;
revoke all on schema pm from public;

do $$ begin
  create type pm.account_kind as enum ('familia', 'profesor', 'profesional');
exception when duplicate_object then null; end $$;
do $$ begin
  create type pm.membership_status as enum ('pending', 'active', 'revoked', 'rejected');
exception when duplicate_object then null; end $$;
do $$ begin
  create type pm.link_purpose as enum ('familia', 'profesor', 'profesional', 'dispositivo_alumno');
exception when duplicate_object then null; end $$;
do $$ begin
  create type pm.wrap_kind as enum ('account', 'device', 'recovery');
exception when duplicate_object then null; end $$;

create table if not exists pm.accounts (
  id uuid primary key references auth.users (id) on delete cascade,
  kind pm.account_kind not null,
  display_name text not null check (char_length(display_name) between 1 and 80),
  locale text not null default 'es' check (locale in ('es', 'ca', 'gl', 'eu', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists pm.students (
  id uuid primary key default gen_random_uuid(),
  public_code text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  created_by uuid not null references pm.accounts (id),
  dek_version int not null default 1 check (dek_version >= 1),
  legacy_retired_at timestamptz,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists pm.memberships (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references pm.students (id) on delete cascade,
  account_id uuid not null references pm.accounts (id) on delete cascade,
  kind pm.account_kind not null,
  status pm.membership_status not null default 'pending',
  is_owner boolean not null default false,
  can_read boolean not null default false,
  can_write_diary boolean not null default false,
  can_write_agenda boolean not null default false,
  can_send_materials boolean not null default false,
  can_manage_goals boolean not null default false,
  can_invite boolean not null default false,
  can_approve boolean not null default false,
  can_revoke boolean not null default false,
  can_export boolean not null default false,
  can_manage_devices boolean not null default false,
  invited_by uuid references pm.accounts (id),
  approved_by uuid references pm.accounts (id),
  approved_at timestamptz,
  revoked_by uuid references pm.accounts (id),
  revoked_at timestamptz,
  revoke_reason text,
  created_at timestamptz not null default now(),
  unique (student_id, account_id)
);

create table if not exists pm.devices (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references pm.accounts (id) on delete cascade,
  student_id uuid not null references pm.students (id) on delete cascade,
  label text not null default '' check (char_length(label) <= 40),
  platform text not null default 'android' check (platform in ('android', 'web', 'other')),
  public_key text not null check (char_length(public_key) between 32 and 2048),
  secret_hash bytea,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz,
  approved_at timestamptz,
  revoked_at timestamptz,
  check (account_id is not null or secret_hash is not null)
);

create table if not exists pm.link_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash bytea not null unique,
  student_id uuid not null references pm.students (id) on delete cascade,
  issued_by uuid not null references pm.accounts (id),
  purpose pm.link_purpose not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  consumed_by uuid references pm.accounts (id),
  created_membership_id uuid references pm.memberships (id),
  created_device_id uuid references pm.devices (id),
  created_at timestamptz not null default now()
);

create table if not exists pm.key_wraps (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references pm.students (id) on delete cascade,
  dek_version int not null check (dek_version >= 1),
  wrap_kind pm.wrap_kind not null,
  account_id uuid references pm.accounts (id) on delete cascade,
  device_id uuid references pm.devices (id) on delete cascade,
  wrapped_dek text not null check (char_length(wrapped_dek) between 24 and 4096),
  created_by uuid references pm.accounts (id),
  created_at timestamptz not null default now(),
  check (
    (wrap_kind = 'account' and account_id is not null and device_id is null)
    or (wrap_kind = 'device' and device_id is not null and account_id is null)
    or (wrap_kind = 'recovery' and account_id is null and device_id is null)
  )
);

create table if not exists pm.sync_events (
  id bigserial primary key,
  student_id uuid not null references pm.students (id) on delete cascade,
  event_id uuid not null,
  dek_version int not null check (dek_version >= 1),
  kind text not null,
  sender_device_id uuid references pm.devices (id),
  device_seq bigint not null default 0 check (device_seq >= 0),
  client_time timestamptz not null default now(),
  payload text not null,
  created_at timestamptz not null default now(),
  unique (student_id, event_id)
);

create table if not exists pm.consents (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references pm.students (id) on delete cascade,
  account_id uuid not null references pm.accounts (id),
  purpose text not null check (purpose in ('sync', 'school_sharing', 'export')),
  text_version text not null check (char_length(text_version) between 1 and 40),
  given_at timestamptz not null default now(),
  withdrawn_at timestamptz
);

create table if not exists pm.audit_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  student_id uuid,
  action text not null check (char_length(action) between 1 and 80),
  meta jsonb not null default '{}'::jsonb,
  check (not (meta ?| array['token', 'secret', 'password', 'wrapped_dek', 'payload', 'device_secret']))
);

create table if not exists pm.rate_limits (
  actor uuid not null,
  action text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (actor, action, window_start)
);

create unique index if not exists pm_key_wraps_account_uidx
  on pm.key_wraps (student_id, dek_version, account_id) where wrap_kind = 'account';
create unique index if not exists pm_key_wraps_device_uidx
  on pm.key_wraps (student_id, dek_version, device_id) where wrap_kind = 'device';
create unique index if not exists pm_key_wraps_recovery_uidx
  on pm.key_wraps (student_id, dek_version) where wrap_kind = 'recovery';
create unique index if not exists pm_devices_live_key_uidx
  on pm.devices (student_id, public_key) where revoked_at is null;
create index if not exists pm_memberships_account_idx on pm.memberships (account_id, status);
create index if not exists pm_memberships_student_idx on pm.memberships (student_id, status);
create index if not exists pm_sync_events_student_idx on pm.sync_events (student_id, id);
create index if not exists pm_devices_account_idx on pm.devices (account_id) where revoked_at is null;
create index if not exists pm_audit_student_idx on pm.audit_log (student_id, at desc);

-- ---------------------------------------------------------------------------
-- Utilidades internas. No se conceden a anon ni a authenticated.
-- ---------------------------------------------------------------------------
create or replace function pm.err(_code text, _msg text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object('ok', false, 'code', _code, 'error', _msg);
$$;

create or replace function pm.confirmed(_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = _uid and u.email_confirmed_at is not null
  );
$$;

create or replace function pm.audit(_student uuid, _action text, _meta jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into pm.audit_log (actor_id, student_id, action, meta)
  values (auth.uid(), _student, left(_action, 80), coalesce(_meta, '{}'::jsonb));
end;
$$;

-- true = todavía dentro del cupo. El incremento se conserva si el RPC no lanza excepción.
create or replace function pm.bump(_actor uuid, _action text, _limit int, _window interval)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  w timestamptz := date_bin(_window, now(), timestamptz '2000-01-01');
  c int;
begin
  if _actor is null then
    return false;
  end if;
  delete from pm.rate_limits
  where actor = _actor and window_start < now() - interval '2 days';
  insert into pm.rate_limits (actor, action, window_start, count)
  values (_actor, _action, w, 1)
  on conflict (actor, action, window_start)
  do update set count = pm.rate_limits.count + 1
  returning count into c;
  return c <= _limit;
end;
$$;

create or replace function pm.base32_encode(_raw bytea)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  bits int := 0;
  value bigint := 0;
  out text := '';
  i int;
  b int;
begin
  if _raw is null then return null; end if;
  for i in 0..octet_length(_raw) - 1 loop
    b := get_byte(_raw, i);
    value := (value << 8) | b;
    bits := bits + 8;
    while bits >= 5 loop
      bits := bits - 5;
      out := out || substr(alphabet, (((value >> bits) & 31) + 1)::int, 1);
      -- Solo quedan los bits aún no escritos: si no, bigint se da la vuelta a los 64 bits
      -- y el código no coincidiría con el que calcula la tablet.
      if bits > 0 then value := value & ((1 << bits) - 1); else value := 0; end if;
    end loop;
  end loop;
  if bits > 0 then
    out := out || substr(alphabet, ((((value << (5 - bits)) & 31) + 1))::int, 1);
  end if;
  return out;
end;
$$;

create or replace function pm.base32_decode(_text text)
returns bytea
language plpgsql
immutable
set search_path = ''
as $$
declare
  alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  s text := translate(upper(_text), 'ILO', '110');
  bits int := 0;
  value bigint := 0;
  hex text := '';
  i int;
  idx int;
  produced int := 0;
begin
  if s is null or s = '' then return null; end if;
  for i in 1..char_length(s) loop
    idx := position(substr(s, i, 1) in alphabet) - 1;
    if idx < 0 then return null; end if;
    value := (value << 5) | idx;
    bits := bits + 5;
    if bits >= 8 then
      bits := bits - 8;
      hex := hex || lpad(to_hex(((value >> bits) & 255)::int), 2, '0');
      produced := produced + 1;
      if bits > 0 then value := value & ((1 << bits) - 1); else value := 0; end if;
    end if;
  end loop;
  if bits > 0 and ((value & ((1 << bits) - 1)) <> 0) then
    return null;
  end if;
  if produced <> 32 then return null; end if;
  return decode(hex, 'hex');
end;
$$;

-- Acepta el token en base64url (QR) o en base32 Crockford agrupado (dictado). NULL si no es válido.
create or replace function pm.decode_token(_token text)
returns bytea
language plpgsql
immutable
set search_path = ''
as $$
declare
  compact text := regexp_replace(coalesce(_token, ''), '\s+', '', 'g');
  alnum text := regexp_replace(compact, '[^0-9A-Za-z]', '', 'g');
  b64 text;
begin
  if char_length(alnum) = 52 and compact !~ '[+/=]' then
    return pm.base32_decode(alnum);
  end if;
  b64 := translate(regexp_replace(compact, '[^0-9A-Za-z\-_]', '', 'g'), '-_', '+/');
  if char_length(b64) = 43 then
    b64 := b64 || '=';
  elsif char_length(b64) <> 44 then
    return null;
  end if;
  begin
    if octet_length(decode(b64, 'base64')) = 32 then
      return decode(b64, 'base64');
    end if;
  exception when others then
    return null;
  end;
  return null;
end;
$$;

create or replace function pm.default_flags(_kind pm.account_kind)
returns table (
  can_read boolean, can_write_diary boolean, can_write_agenda boolean,
  can_send_materials boolean, can_manage_goals boolean, can_invite boolean,
  can_approve boolean, can_revoke boolean, can_export boolean, can_manage_devices boolean
)
language sql
immutable
set search_path = ''
as $$
  select true, true, true, true, true, true, false, false, true, false
  where _kind = 'familia'
  union all
  select true, false, true, true, true, true, false, false, true, false
  where _kind = 'profesor'
  union all
  select true, false, false, true, true, true, false, false, true, false
  where _kind = 'profesional';
$$;

create or replace function pm.perm_ok(_perm text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select _perm in (
    'can_read', 'can_write_diary', 'can_write_agenda', 'can_send_materials',
    'can_manage_goals', 'can_invite', 'can_approve', 'can_revoke', 'can_export',
    'can_manage_devices'
  );
$$;

create or replace function pm.has_perm(_student uuid, _perm text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select pm.perm_ok(_perm) and exists (
    select 1 from pm.memberships m
    where m.student_id = _student
      and m.account_id = auth.uid()
      and m.status = 'active'
      and case _perm
        when 'can_read' then m.can_read
        when 'can_write_diary' then m.can_write_diary
        when 'can_write_agenda' then m.can_write_agenda
        when 'can_send_materials' then m.can_send_materials
        when 'can_manage_goals' then m.can_manage_goals
        when 'can_invite' then m.can_invite
        when 'can_approve' then m.can_approve
        when 'can_revoke' then m.can_revoke
        when 'can_export' then m.can_export
        when 'can_manage_devices' then m.can_manage_devices
        else false
      end
  );
$$;

create or replace function pm.is_involved(_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from pm.memberships m
    where m.student_id = _student
      and m.account_id = auth.uid()
      and m.status in ('pending', 'active')
  );
$$;

create or replace function pm.is_owner(_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from pm.memberships m
    where m.student_id = _student and m.account_id = auth.uid()
      and m.status = 'active' and m.is_owner
  );
$$;

create or replace function pm.perm_for_kind(_kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case _kind
    when 'diary' then 'can_write_diary'
    when 'diary_del' then 'can_write_diary'
    when 'agenda' then 'can_write_agenda'
    when 'agenda_del' then 'can_write_agenda'
    when 'materials' then 'can_send_materials'
    when 'goals' then 'can_manage_goals'
    when 'goals_del' then 'can_manage_goals'
    when 'message' then 'can_read'
    when 'state' then 'can_read'
    when 'rotation' then 'can_revoke'
    else null
  end;
$$;

create or replace function pm.ciphertext_ok(_payload text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select _payload is not null
    and char_length(_payload) between 16 and 2000000
    and _payload !~ '^[[:space:]]*[\{\[]'
    and left(_payload, 5) <> 'data:'
    and _payload !~ '[[:cntrl:]]'
    and _payload ~ '^[A-Za-z0-9+/=_-]+$';
$$;

create or replace function pm.public_key_ok(_key text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select _key is not null
    and char_length(btrim(_key)) between 32 and 2048
    and _key !~ '[[:cntrl:]{}"'']'
    and _key !~* 'private|service_role|sb_secret';
$$;

create or replace function pm.flags_json(_m pm.memberships)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'can_read', _m.can_read,
    'can_write_diary', _m.can_write_diary,
    'can_write_agenda', _m.can_write_agenda,
    'can_send_materials', _m.can_send_materials,
    'can_manage_goals', _m.can_manage_goals,
    'can_invite', _m.can_invite,
    'can_approve', _m.can_approve,
    'can_revoke', _m.can_revoke,
    'can_export', _m.can_export,
    'can_manage_devices', _m.can_manage_devices,
    'is_owner', _m.is_owner
  );
$$;

-- ---------------------------------------------------------------------------
-- RPC públicas
-- ---------------------------------------------------------------------------
create or replace function public.pm_create_account(_kind text, _display_name text, _locale text default 'es')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  rec pm.accounts;
  clean text := btrim(coalesce(_display_name, ''));
  loc text := lower(btrim(coalesce(_locale, 'es')));
begin
  if uid is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if not pm.confirmed(uid) then raise exception 'Confirma el correo antes de crear la cuenta' using errcode = '42501'; end if;
  if _kind not in ('familia', 'profesor', 'profesional') then
    return pm.err('kind', 'El tipo de cuenta debe ser familia, profesor o profesional.');
  end if;
  if clean = '' or char_length(clean) > 80 or clean ~ '[[:cntrl:]]' then
    return pm.err('name', 'Escribe un nombre de 1 a 80 caracteres.');
  end if;
  if loc not in ('es', 'ca', 'gl', 'eu', 'en') then loc := 'es'; end if;
  insert into pm.accounts (id, kind, display_name, locale)
  values (uid, _kind::pm.account_kind, clean, loc)
  on conflict (id) do update
    set display_name = excluded.display_name, locale = excluded.locale, updated_at = now()
    where pm.accounts.kind = excluded.kind
  returning * into rec;
  if not found then
    return pm.err('kind', 'Esta cuenta ya es de otro tipo. No se puede cambiar.');
  end if;
  perform pm.audit(null, 'account_upsert', jsonb_build_object('kind', _kind));
  return jsonb_build_object('ok', true, 'id', rec.id, 'kind', rec.kind, 'display_name', rec.display_name, 'locale', rec.locale);
end;
$$;

create or replace function public.pm_create_student(_display_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  acct pm.accounts;
  rec pm.students;
  clean text := btrim(coalesce(_display_name, ''));
  n int;
begin
  if uid is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if not pm.confirmed(uid) then raise exception 'Confirma el correo antes de continuar' using errcode = '42501'; end if;
  select * into acct from pm.accounts a where a.id = uid;
  if not found then return pm.err('account', 'Crea primero tu cuenta.'); end if;
  if clean = '' or char_length(clean) > 40 or clean ~ '[[:cntrl:]]' then
    return pm.err('name', 'El nombre de la ficha debe tener entre 1 y 40 caracteres.');
  end if;
  if not pm.bump(uid, 'create_student', 60, interval '1 hour') then
    return pm.err('rate', 'Demasiadas fichas seguidas. Prueba más tarde.');
  end if;
  select count(*) into n
  from pm.students s
  join pm.memberships m on m.student_id = s.id
  where m.account_id = uid and m.is_owner and s.deleted_at is null;
  if n >= 200 then return pm.err('limit', 'Esta cuenta ya tiene 200 fichas.'); end if;
  insert into pm.students (display_name, created_by) values (clean, uid) returning * into rec;
  insert into pm.memberships (
    student_id, account_id, kind, status, is_owner,
    can_read, can_write_diary, can_write_agenda, can_send_materials, can_manage_goals,
    can_invite, can_approve, can_revoke, can_export, can_manage_devices,
    invited_by, approved_by, approved_at
  ) values (
    rec.id, uid, acct.kind, 'active', true,
    true, true, true, true, true, true, true, true, true, true,
    uid, uid, now()
  );
  perform pm.audit(rec.id, 'student_create', '{}'::jsonb);
  return jsonb_build_object(
    'ok', true, 'student_id', rec.id, 'public_code', rec.public_code,
    'display_name', rec.display_name, 'dek_version', rec.dek_version
  );
end;
$$;

create or replace function public.pm_create_link_token(_student uuid, _purpose text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  raw bytea;
  exp timestamptz := now() + interval '5 minutes';
  code text;
  typed text;
begin
  if uid is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if _purpose not in ('familia', 'profesor', 'profesional', 'dispositivo_alumno') then
    return pm.err('purpose', 'El destino de la invitación no es válido.');
  end if;
  if not exists (select 1 from pm.students s where s.id = _student and s.deleted_at is null) then
    return pm.err('missing', 'Ficha no encontrada.');
  end if;
  if not pm.has_perm(_student, 'can_invite') then
    raise exception 'No puedes invitar a esta ficha' using errcode = '42501';
  end if;
  if not pm.bump(uid, 'create_link_token', 10, interval '1 hour') then
    return pm.err('rate', 'Demasiadas invitaciones. Prueba dentro de una hora.');
  end if;
  select s.public_code into code from pm.students s where s.id = _student;
  raw := extensions.gen_random_bytes(32);
  typed := pm.base32_encode(raw);
  insert into pm.link_tokens (token_hash, student_id, issued_by, purpose, expires_at)
  values (extensions.digest(raw, 'sha256'), _student, uid, _purpose::pm.link_purpose, exp);
  perform pm.audit(_student, 'link_token_create', jsonb_build_object('purpose', _purpose));
  return jsonb_build_object(
    'ok', true,
    'token', rtrim(translate(encode(raw, 'base64'), '+/', '-_'), '='),
    'typed', substring(typed, 1, 4) || '-' || substring(typed, 5, 4) || '-' || substring(typed, 9, 4) || '-' ||
             substring(typed, 13, 4) || '-' || substring(typed, 17, 4) || '-' || substring(typed, 21, 4) || '-' ||
             substring(typed, 25, 4) || '-' || substring(typed, 29, 4) || '-' || substring(typed, 33, 4) || '-' ||
             substring(typed, 37, 4) || '-' || substring(typed, 41, 4) || '-' || substring(typed, 45, 4) || '-' ||
             substring(typed, 49, 4),
    'expires_at', exp,
    'student_public_code', code,
    'purpose', _purpose
  );
end;
$$;

create or replace function public.pm_redeem_link_token(_token text, _device_public_key text, _device_label text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  raw bytea;
  tok pm.link_tokens;
  acct pm.accounts;
  flags record;
  rec pm.memberships;
  auto_active boolean := false;
  dev_id uuid;
  purpose_kind pm.account_kind;
begin
  if uid is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if not pm.confirmed(uid) then raise exception 'Confirma el correo antes de continuar' using errcode = '42501'; end if;
  if not pm.bump(uid, 'redeem_link_token', 20, interval '1 hour') then
    return pm.err('rate', 'Demasiados intentos. Prueba más tarde.');
  end if;
  if not pm.public_key_ok(_device_public_key) then
    return pm.err('device', 'La clave pública del dispositivo no es válida.');
  end if;
  raw := pm.decode_token(_token);
  if raw is null then return pm.err('invalid', 'Código no válido.'); end if;
  select * into tok from pm.link_tokens t where t.token_hash = extensions.digest(raw, 'sha256') for update;
  if not found then return pm.err('invalid', 'Código no válido.'); end if;
  if tok.consumed_at is not null then return pm.err('consumed', 'Este código ya se ha usado.'); end if;
  if tok.expires_at <= now() then return pm.err('expired', 'Este código ha caducado. Pide uno nuevo (valen 5 minutos).'); end if;
  if tok.purpose = 'dispositivo_alumno' then
    return pm.err('purpose', 'La tablet del alumno se vincula con la función correspondiente.');
  end if;
  if exists (select 1 from pm.students s where s.id = tok.student_id and s.deleted_at is not null) then
    return pm.err('missing', 'Esta ficha ya no está disponible.');
  end if;
  select * into acct from pm.accounts a where a.id = uid;
  if not found then return pm.err('account', 'Crea primero tu cuenta.'); end if;
  purpose_kind := tok.purpose::text::pm.account_kind;
  if acct.kind <> purpose_kind then
    return pm.err('kind', 'Este código es para una cuenta de tipo ' || purpose_kind::text || '.');
  end if;
  if exists (
    select 1 from pm.memberships m
    where m.student_id = tok.student_id and m.account_id = uid and m.status = 'active'
  ) then
    auto_active := true;
  end if;
  select * into flags from pm.default_flags(acct.kind);
  insert into pm.memberships (
    student_id, account_id, kind, status, is_owner,
    can_read, can_write_diary, can_write_agenda, can_send_materials, can_manage_goals,
    can_invite, can_approve, can_revoke, can_export, can_manage_devices,
    invited_by, approved_by, approved_at
  ) values (
    tok.student_id, uid, acct.kind,
    case when auto_active then 'active'::pm.membership_status else 'pending'::pm.membership_status end,
    false,
    flags.can_read, flags.can_write_diary, flags.can_write_agenda, flags.can_send_materials, flags.can_manage_goals,
    flags.can_invite, flags.can_approve, flags.can_revoke, flags.can_export, flags.can_manage_devices,
    tok.issued_by,
    case when auto_active then uid else null end,
    case when auto_active then now() else null end
  )
  on conflict (student_id, account_id) do update set
    status = case when pm.memberships.status = 'active' then 'active'::pm.membership_status else 'pending'::pm.membership_status end,
    kind = case when pm.memberships.status = 'active' then pm.memberships.kind else excluded.kind end,
    is_owner = pm.memberships.is_owner,
    can_read = case when pm.memberships.status = 'active' then pm.memberships.can_read else excluded.can_read end,
    can_write_diary = case when pm.memberships.status = 'active' then pm.memberships.can_write_diary else excluded.can_write_diary end,
    can_write_agenda = case when pm.memberships.status = 'active' then pm.memberships.can_write_agenda else excluded.can_write_agenda end,
    can_send_materials = case when pm.memberships.status = 'active' then pm.memberships.can_send_materials else excluded.can_send_materials end,
    can_manage_goals = case when pm.memberships.status = 'active' then pm.memberships.can_manage_goals else excluded.can_manage_goals end,
    can_invite = case when pm.memberships.status = 'active' then pm.memberships.can_invite else excluded.can_invite end,
    can_approve = case when pm.memberships.status = 'active' then pm.memberships.can_approve else excluded.can_approve end,
    can_revoke = case when pm.memberships.status = 'active' then pm.memberships.can_revoke else excluded.can_revoke end,
    can_export = case when pm.memberships.status = 'active' then pm.memberships.can_export else excluded.can_export end,
    can_manage_devices = case when pm.memberships.status = 'active' then pm.memberships.can_manage_devices else excluded.can_manage_devices end,
    invited_by = excluded.invited_by,
    approved_by = case when pm.memberships.status = 'active' then pm.memberships.approved_by else null end,
    approved_at = case when pm.memberships.status = 'active' then pm.memberships.approved_at else null end,
    revoked_by = null,
    revoked_at = null,
    revoke_reason = null
  returning * into rec;

  insert into pm.devices (account_id, student_id, label, public_key, approved_at)
  values (uid, tok.student_id, left(coalesce(nullif(btrim(_device_label), ''), 'Dispositivo'), 40), btrim(_device_public_key), case when rec.status = 'active' then now() else null end)
  on conflict (student_id, public_key) where revoked_at is null
  do update set label = excluded.label, account_id = excluded.account_id,
    approved_at = coalesce(pm.devices.approved_at, excluded.approved_at), last_seen_at = now()
  returning id into dev_id;

  update pm.link_tokens
  set consumed_at = now(), consumed_by = uid, created_membership_id = rec.id, created_device_id = dev_id
  where id = tok.id;
  perform pm.audit(tok.student_id, 'link_token_redeem', jsonb_build_object('membership', rec.id, 'auto', auto_active));
  return jsonb_build_object(
    'ok', true, 'membership_id', rec.id, 'student_id', rec.student_id,
    'status', rec.status, 'auto', auto_active, 'device_id', dev_id
  );
end;
$$;

create or replace function public.pm_redeem_student_device(_token text, _device_public_key text, _device_label text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  sentinel uuid := '00000000-0000-0000-0000-0000000000a1';
  raw bytea;
  tok pm.link_tokens;
  dev_id uuid;
  claim text;
  claim_raw bytea;
  auto_ok boolean := false;
begin
  if not pm.bump(coalesce(uid, sentinel), 'redeem_student_device', 30, interval '10 minutes') then
    return pm.err('rate', 'Demasiados intentos. Prueba más tarde.');
  end if;
  if not pm.public_key_ok(_device_public_key) then
    return pm.err('device', 'La clave pública del dispositivo no es válida.');
  end if;
  raw := pm.decode_token(_token);
  if raw is null then return pm.err('invalid', 'Código no válido.'); end if;
  select * into tok from pm.link_tokens t where t.token_hash = extensions.digest(raw, 'sha256') for update;
  if not found or tok.purpose <> 'dispositivo_alumno' then return pm.err('invalid', 'Código no válido.'); end if;
  if tok.consumed_at is not null then return pm.err('consumed', 'Este código ya se ha usado.'); end if;
  if tok.expires_at <= now() then return pm.err('expired', 'Este código ha caducado. Pide uno nuevo (valen 5 minutos).'); end if;
  if exists (select 1 from pm.students s where s.id = tok.student_id and s.deleted_at is not null) then
    return pm.err('missing', 'Esta ficha ya no está disponible.');
  end if;
  if uid is not null and (pm.has_perm(tok.student_id, 'can_manage_devices') or pm.has_perm(tok.student_id, 'can_approve')) then
    auto_ok := true;
  end if;
  claim_raw := extensions.gen_random_bytes(32);
  claim := rtrim(translate(encode(claim_raw, 'base64'), '+/', '-_'), '=');
  insert into pm.devices (account_id, student_id, label, public_key, secret_hash, approved_at)
  values (
    null, tok.student_id, left(coalesce(nullif(btrim(_device_label), ''), 'Tablet del alumno'), 40),
    btrim(_device_public_key), extensions.digest(claim_raw, 'sha256'),
    case when auto_ok then now() else null end
  )
  on conflict (student_id, public_key) where revoked_at is null
  do update set
    label = excluded.label,
    secret_hash = case when pm.devices.approved_at is null then excluded.secret_hash else pm.devices.secret_hash end,
    approved_at = coalesce(pm.devices.approved_at, excluded.approved_at),
    last_seen_at = now()
  returning id, (approved_at is not null) into dev_id, auto_ok;
  update pm.link_tokens
  set consumed_at = now(), consumed_by = uid, created_device_id = dev_id
  where id = tok.id;
  perform pm.audit(tok.student_id, 'student_device_redeem', jsonb_build_object('device', dev_id, 'approved', auto_ok));
  return jsonb_build_object(
    'ok', true, 'device_id', dev_id, 'student_id', tok.student_id,
    'status', case when auto_ok then 'active' else 'pending' end,
    'device_secret', claim
  );
end;
$$;

create or replace function public.pm_device_status(_device uuid, _device_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  raw bytea := pm.decode_token(_device_secret);
  dev pm.devices;
begin
  if raw is null or not pm.bump(coalesce(_device, '00000000-0000-0000-0000-0000000000a1'), 'device_status', 60, interval '10 minutes') then
    return jsonb_build_object('ok', true, 'status', 'unknown');
  end if;
  select * into dev from pm.devices d where d.id = _device;
  if not found or dev.secret_hash is distinct from extensions.digest(raw, 'sha256') then
    return jsonb_build_object('ok', true, 'status', 'unknown');
  end if;
  if dev.revoked_at is not null then return jsonb_build_object('ok', true, 'status', 'revoked'); end if;
  if dev.approved_at is null then return jsonb_build_object('ok', true, 'status', 'pending'); end if;
  return jsonb_build_object('ok', true, 'status', 'active', 'dek_version', (select dek_version from pm.students s where s.id = dev.student_id));
end;
$$;

create or replace function public.pm_approve_device(_device uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  dev pm.devices;
begin
  if uid is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  select * into dev from pm.devices d where d.id = _device for update;
  if not found then return pm.err('missing', 'Dispositivo no encontrado.'); end if;
  if not (pm.has_perm(dev.student_id, 'can_manage_devices') or pm.has_perm(dev.student_id, 'can_approve')) then
    raise exception 'No puedes aprobar dispositivos de esta ficha' using errcode = '42501';
  end if;
  if dev.revoked_at is not null then return pm.err('revoked', 'Este dispositivo está revocado.'); end if;
  update pm.devices set approved_at = coalesce(approved_at, now()) where id = dev.id returning * into dev;
  perform pm.audit(dev.student_id, 'device_approve', jsonb_build_object('device', dev.id));
  return jsonb_build_object('ok', true, 'device_id', dev.id, 'status', 'active');
end;
$$;

create or replace function public.pm_revoke_device(_device uuid, _reason text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  dev pm.devices;
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  select * into dev from pm.devices d where d.id = _device for update;
  if not found then return pm.err('missing', 'Dispositivo no encontrado.'); end if;
  if dev.account_id is distinct from auth.uid()
     and not (pm.has_perm(dev.student_id, 'can_revoke') or pm.has_perm(dev.student_id, 'can_manage_devices')) then
    raise exception 'No puedes revocar este dispositivo' using errcode = '42501';
  end if;
  update pm.devices set revoked_at = coalesce(revoked_at, now()) where id = dev.id;
  perform pm.audit(dev.student_id, 'device_revoke', jsonb_build_object('device', dev.id));
  return jsonb_build_object('ok', true, 'device_id', dev.id);
end;
$$;

create or replace function public.pm_approve_membership(_membership uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec pm.memberships;
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  select * into rec from pm.memberships m where m.id = _membership for update;
  if not found then return pm.err('missing', 'Solicitud no encontrada.'); end if;
  if not pm.has_perm(rec.student_id, 'can_approve') then
    raise exception 'No puedes aprobar vinculaciones de esta ficha' using errcode = '42501';
  end if;
  if rec.status <> 'pending' then return pm.err('state', 'Esta solicitud ya no está pendiente.'); end if;
  if rec.account_id = auth.uid() then return pm.err('self', 'Otra persona con permiso debe aprobar tu solicitud.'); end if;
  update pm.memberships
  set status = 'active', approved_by = auth.uid(), approved_at = now()
  where id = rec.id returning * into rec;
  update pm.devices set approved_at = coalesce(approved_at, now())
  where account_id = rec.account_id and student_id = rec.student_id and revoked_at is null;
  perform pm.audit(rec.student_id, 'membership_approve', jsonb_build_object('membership', rec.id));
  return jsonb_build_object('ok', true, 'membership_id', rec.id, 'status', rec.status, 'student_id', rec.student_id);
end;
$$;

create or replace function public.pm_reject_membership(_membership uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec pm.memberships;
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  select * into rec from pm.memberships m where m.id = _membership for update;
  if not found or rec.status <> 'pending' or not pm.has_perm(rec.student_id, 'can_approve') then
    raise exception 'Solicitud no disponible' using errcode = '42501';
  end if;
  update pm.memberships set status = 'rejected' where id = rec.id;
  perform pm.audit(rec.student_id, 'membership_reject', jsonb_build_object('membership', rec.id));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.pm_revoke_membership(_membership uuid, _reason text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec pm.memberships;
  owners int;
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  select * into rec from pm.memberships m where m.id = _membership for update;
  if not found then return pm.err('missing', 'Vinculación no encontrada.'); end if;
  if rec.account_id <> auth.uid() and not pm.has_perm(rec.student_id, 'can_revoke') then
    raise exception 'No puedes revocar esta vinculación' using errcode = '42501';
  end if;
  if rec.status <> 'active' then return pm.err('state', 'Solo se pueden revocar vinculaciones activas.'); end if;
  if rec.is_owner then
    select count(*) into owners from pm.memberships m
    where m.student_id = rec.student_id and m.is_owner and m.status = 'active';
    if owners <= 1 then
      return pm.err('owner', 'Tiene que quedar un tutor. Puedes borrar la ficha si ya no se va a usar.');
    end if;
  end if;
  update pm.memberships
  set status = 'revoked', revoked_by = auth.uid(), revoked_at = now(), revoke_reason = left(coalesce(_reason, ''), 200)
  where id = rec.id;
  update pm.devices set revoked_at = now()
  where account_id = rec.account_id and student_id = rec.student_id and revoked_at is null;
  perform pm.audit(rec.student_id, 'membership_revoke', jsonb_build_object('membership', rec.id));
  return jsonb_build_object('ok', true, 'membership_id', rec.id);
end;
$$;

create or replace function public.pm_set_membership_permissions(_membership uuid, _perms jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec pm.memberships;
  k text;
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  select * into rec from pm.memberships m where m.id = _membership for update;
  if not found then return pm.err('missing', 'Vinculación no encontrada.'); end if;
  if not pm.has_perm(rec.student_id, 'can_approve') then
    raise exception 'No puedes cambiar permisos de esta ficha' using errcode = '42501';
  end if;
  if rec.status <> 'active' then return pm.err('state', 'La vinculación no está activa.'); end if;
  if rec.is_owner and rec.account_id = auth.uid() then
    return pm.err('owner', 'El tutor no puede quitarse el control desde aquí.');
  end if;
  if _perms is null or jsonb_typeof(_perms) <> 'object' then
    return pm.err('perms', 'Los permisos no tienen la forma esperada.');
  end if;
  foreach k in array array[
    'can_read', 'can_write_diary', 'can_write_agenda', 'can_send_materials', 'can_manage_goals',
    'can_invite', 'can_approve', 'can_revoke', 'can_export', 'can_manage_devices'
  ] loop
    if _perms ? k and jsonb_typeof(_perms -> k) <> 'boolean' then
      return pm.err('perms', 'Cada permiso debe ser sí o no.');
    end if;
  end loop;
  update pm.memberships set
    can_read = coalesce((_perms ->> 'can_read')::boolean, can_read),
    can_write_diary = coalesce((_perms ->> 'can_write_diary')::boolean, can_write_diary),
    can_write_agenda = coalesce((_perms ->> 'can_write_agenda')::boolean, can_write_agenda),
    can_send_materials = coalesce((_perms ->> 'can_send_materials')::boolean, can_send_materials),
    can_manage_goals = coalesce((_perms ->> 'can_manage_goals')::boolean, can_manage_goals),
    can_invite = coalesce((_perms ->> 'can_invite')::boolean, can_invite),
    can_approve = case when is_owner then true else coalesce((_perms ->> 'can_approve')::boolean, can_approve) end,
    can_revoke = case when is_owner then true else coalesce((_perms ->> 'can_revoke')::boolean, can_revoke) end,
    can_export = coalesce((_perms ->> 'can_export')::boolean, can_export),
    can_manage_devices = case when is_owner then true else coalesce((_perms ->> 'can_manage_devices')::boolean, can_manage_devices) end
  where id = rec.id
  returning * into rec;
  perform pm.audit(rec.student_id, 'membership_permissions', jsonb_build_object('membership', rec.id));
  return jsonb_build_object('ok', true, 'membership_id', rec.id, 'permissions', pm.flags_json(rec));
end;
$$;

create or replace function public.pm_register_device(_student uuid, _public_key text, _label text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  dev_id uuid;
begin
  if uid is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if not pm.has_perm(_student, 'can_read') then
    raise exception 'No tienes acceso a esta ficha' using errcode = '42501';
  end if;
  if not pm.public_key_ok(_public_key) then return pm.err('device', 'La clave pública del dispositivo no es válida.'); end if;
  if not pm.bump(uid, 'register_device', 30, interval '1 hour') then
    return pm.err('rate', 'Demasiados dispositivos seguidos.');
  end if;
  insert into pm.devices (account_id, student_id, label, public_key, approved_at)
  values (uid, _student, left(coalesce(nullif(btrim(_label), ''), 'Dispositivo'), 40), btrim(_public_key), now())
  on conflict (student_id, public_key) where revoked_at is null
  do update set label = excluded.label, last_seen_at = now(), approved_at = coalesce(pm.devices.approved_at, now())
  returning id into dev_id;
  perform pm.audit(_student, 'device_register', jsonb_build_object('device', dev_id));
  return jsonb_build_object('ok', true, 'device_id', dev_id, 'status', 'active');
end;
$$;

create or replace function public.pm_put_key_wrap(
  _student uuid, _dek_version int, _wrap_kind text, _account uuid, _device uuid, _wrapped text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  cur int;
  own_device boolean := false;
begin
  if uid is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if not exists (select 1 from pm.students s where s.id = _student and s.deleted_at is null) then
    return pm.err('missing', 'Ficha no encontrada.');
  end if;
  select dek_version into cur from pm.students where id = _student;
  if _dek_version < cur or _dek_version > cur + 1 then
    return pm.err('version', 'La versión de clave no es la actual ni la siguiente.');
  end if;
  if not pm.ciphertext_ok(_wrapped) or char_length(_wrapped) > 4096 then
    return pm.err('wrap', 'El envoltorio tiene que ser la clave cifrada, nunca la clave en claro.');
  end if;
  if _wrap_kind = 'recovery' then
    if not pm.is_owner(_student) then raise exception 'Solo un tutor guarda la recuperación' using errcode = '42501'; end if;
    insert into pm.key_wraps (student_id, dek_version, wrap_kind, wrapped_dek, created_by)
    values (_student, _dek_version, 'recovery', _wrapped, uid)
    on conflict (student_id, dek_version) where wrap_kind = 'recovery'
    do update set wrapped_dek = excluded.wrapped_dek, created_by = uid, created_at = now();
  elsif _wrap_kind = 'account' then
    if _account is null or not exists (
      select 1 from pm.memberships m where m.student_id = _student and m.account_id = _account and m.status in ('pending', 'active')
    ) then
      return pm.err('account', 'Esa cuenta no está vinculada a la ficha.');
    end if;
    if _account <> uid and not pm.has_perm(_student, 'can_approve') then
      raise exception 'No puedes guardar la clave de otra cuenta' using errcode = '42501';
    end if;
    if _account = uid and not pm.has_perm(_student, 'can_read') then
      raise exception 'No tienes acceso a esta ficha' using errcode = '42501';
    end if;
    insert into pm.key_wraps (student_id, dek_version, wrap_kind, account_id, wrapped_dek, created_by)
    values (_student, _dek_version, 'account', _account, _wrapped, uid)
    on conflict (student_id, dek_version, account_id) where wrap_kind = 'account'
    do update set wrapped_dek = excluded.wrapped_dek, created_by = uid, created_at = now();
  elsif _wrap_kind = 'device' then
    select d.account_id = uid into own_device from pm.devices d
    where d.id = _device and d.student_id = _student and d.revoked_at is null;
    if own_device is null then return pm.err('device', 'Dispositivo no encontrado.'); end if;
    if not own_device and not (pm.has_perm(_student, 'can_approve') or pm.has_perm(_student, 'can_manage_devices')) then
      raise exception 'No puedes guardar la clave de otro dispositivo' using errcode = '42501';
    end if;
    insert into pm.key_wraps (student_id, dek_version, wrap_kind, device_id, wrapped_dek, created_by)
    values (_student, _dek_version, 'device', _device, _wrapped, uid)
    on conflict (student_id, dek_version, device_id) where wrap_kind = 'device'
    do update set wrapped_dek = excluded.wrapped_dek, created_by = uid, created_at = now();
  else
    return pm.err('kind', 'Tipo de envoltorio no válido.');
  end if;
  perform pm.audit(_student, 'key_wrap', jsonb_build_object('version', _dek_version, 'kind', _wrap_kind));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.pm_list_key_wraps(_student uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if not pm.is_involved(_student) then raise exception 'No tienes acceso a esta ficha' using errcode = '42501'; end if;
  return jsonb_build_object('ok', true, 'wraps', coalesce((
    select jsonb_agg(jsonb_build_object(
      'dek_version', w.dek_version, 'wrap_kind', w.wrap_kind,
      'account_id', w.account_id, 'device_id', w.device_id, 'wrapped_dek', w.wrapped_dek
    ) order by w.dek_version, w.wrap_kind)
    from pm.key_wraps w
    where w.student_id = _student
      and (
        (w.wrap_kind = 'recovery' and pm.is_owner(_student))
        or (w.wrap_kind = 'account' and w.account_id = uid)
        or (w.wrap_kind = 'device' and exists (
          select 1 from pm.devices d
          where d.id = w.device_id and d.account_id = uid and d.revoked_at is null
        ))
      )
  ), '[]'::jsonb));
end;
$$;

create or replace function public.pm_rotate_dek(_student uuid, _version int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  cur int;
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if not (pm.has_perm(_student, 'can_revoke') or pm.has_perm(_student, 'can_manage_devices')) then
    raise exception 'No puedes rotar la clave de esta ficha' using errcode = '42501';
  end if;
  select dek_version into cur from pm.students where id = _student and deleted_at is null for update;
  if cur is null then return pm.err('missing', 'Ficha no encontrada.'); end if;
  if _version <> cur + 1 then return pm.err('version', 'La versión nueva tiene que ser la actual más uno.'); end if;
  if not exists (select 1 from pm.key_wraps w where w.student_id = _student and w.dek_version = _version) then
    return pm.err('wrap', 'Sube antes el envoltorio de la clave nueva. Si no, nadie podría leer.');
  end if;
  update pm.students set dek_version = _version where id = _student;
  perform pm.audit(_student, 'dek_rotate', jsonb_build_object('version', _version));
  return jsonb_build_object('ok', true, 'dek_version', _version);
end;
$$;

create or replace function public.pm_push_sync_event(
  _student uuid, _kind text, _dek_version int, _event_id uuid, _device_seq bigint,
  _client_time timestamptz, _sender_device uuid, _payload text, _device_secret text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  dev pm.devices;
  need text;
  cur int;
  existing bigint;
  secret_raw bytea;
  allowed boolean := false;
begin
  if _event_id is null or _sender_device is null then return pm.err('event', 'Falta el identificador del cambio.'); end if;
  if not pm.ciphertext_ok(_payload) then
    return pm.err('payload', 'El servidor solo acepta el contenido cifrado.');
  end if;
  need := pm.perm_for_kind(_kind);
  if need is null then return pm.err('kind', 'Tipo de cambio no válido.'); end if;
  if _client_time is not null and _client_time > now() + interval '48 hours' then
    return pm.err('clock', 'La fecha del dispositivo está demasiado adelantada.');
  end if;
  select dek_version into cur from pm.students s where s.id = _student and s.deleted_at is null;
  if cur is null then return pm.err('missing', 'Ficha no encontrada.'); end if;
  if _dek_version <> cur then return pm.err('version', 'Hay una clave más nueva. Actualiza antes de enviar.'); end if;
  select * into dev from pm.devices d where d.id = _sender_device and d.student_id = _student for update;
  if not found or dev.revoked_at is not null or dev.approved_at is null then
    return pm.err('device', 'Este dispositivo no puede enviar.');
  end if;
  if _device_secret is not null and btrim(_device_secret) <> '' then
    if not pm.bump(_sender_device, 'device_push', 240, interval '10 minutes') then
      return pm.err('rate', 'Demasiados envíos desde esta tablet.');
    end if;
    secret_raw := pm.decode_token(_device_secret);
    if secret_raw is null or dev.secret_hash is distinct from extensions.digest(secret_raw, 'sha256') then
      return pm.err('device', 'Este dispositivo no puede enviar.');
    end if;
    allowed := _kind <> 'rotation';
  else
    if uid is null then raise exception 'No autenticado' using errcode = '42501'; end if;
    if dev.account_id is distinct from uid then return pm.err('device', 'Este dispositivo no es de tu cuenta.'); end if;
    allowed := pm.has_perm(_student, need);
    if not allowed then raise exception 'No tienes permiso para este cambio' using errcode = '42501'; end if;
  end if;
  if not allowed then raise exception 'No tienes permiso para este cambio' using errcode = '42501'; end if;
  select id into existing from pm.sync_events e where e.student_id = _student and e.event_id = _event_id;
  if existing is not null then
    return jsonb_build_object('ok', true, 'id', existing, 'duplicate', true);
  end if;
  insert into pm.sync_events (student_id, event_id, dek_version, kind, sender_device_id, device_seq, client_time, payload)
  values (_student, _event_id, _dek_version, _kind, _sender_device, coalesce(_device_seq, 0), coalesce(_client_time, now()), _payload)
  on conflict (student_id, event_id) do nothing
  returning id into existing;
  if existing is null then
    select id into existing from pm.sync_events e where e.student_id = _student and e.event_id = _event_id;
  end if;
  update pm.devices set last_seen_at = now() where id = dev.id;
  return jsonb_build_object('ok', true, 'id', existing, 'duplicate', false);
end;
$$;

create or replace function public.pm_pull_sync_events(
  _student uuid, _after bigint default 0, _device uuid default null, _device_secret text default null, _limit int default 100
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  dev pm.devices;
  secret_raw bytea;
  lim int := least(greatest(coalesce(_limit, 100), 1), 200);
begin
  if _device_secret is not null and btrim(_device_secret) <> '' then
    secret_raw := pm.decode_token(_device_secret);
    select * into dev from pm.devices d where d.id = _device and d.student_id = _student;
    if secret_raw is null or not found or dev.secret_hash is distinct from extensions.digest(secret_raw, 'sha256')
       or dev.revoked_at is not null or dev.approved_at is null then
      perform pm.bump(coalesce(_device, '00000000-0000-0000-0000-0000000000a1'), 'device_pull_fail', 30, interval '10 minutes');
      return pm.err('device', 'Este dispositivo no puede recibir.');
    end if;
  else
    if uid is null then raise exception 'No autenticado' using errcode = '42501'; end if;
    if not pm.has_perm(_student, 'can_read') then
      raise exception 'No puedes ver los cambios de esta ficha' using errcode = '42501';
    end if;
  end if;
  if exists (select 1 from pm.students s where s.id = _student and s.deleted_at is not null) then
    return pm.err('missing', 'Esta ficha ya no está disponible.');
  end if;
  return jsonb_build_object('ok', true, 'events', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', e.id, 'event_id', e.event_id, 'dek_version', e.dek_version, 'kind', e.kind,
      'sender_device_id', e.sender_device_id, 'device_seq', e.device_seq,
      'client_time', e.client_time, 'payload', e.payload
    ) order by e.id)
    from (
      select * from pm.sync_events e
      where e.student_id = _student and e.id > coalesce(_after, 0)
      order by e.id
      limit lim
    ) e
  ), '[]'::jsonb));
end;
$$;

create or replace function public.pm_pull_device_wraps(_device uuid, _device_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  raw bytea := pm.decode_token(_device_secret);
  dev pm.devices;
begin
  select * into dev from pm.devices d where d.id = _device;
  if raw is null or not found or dev.secret_hash is distinct from extensions.digest(raw, 'sha256')
     or dev.revoked_at is not null or dev.approved_at is null then
    return pm.err('device', 'Este dispositivo no puede recibir la clave.');
  end if;
  return jsonb_build_object('ok', true, 'dek_version', (select dek_version from pm.students s where s.id = dev.student_id), 'wraps', coalesce((
    select jsonb_agg(jsonb_build_object('dek_version', w.dek_version, 'wrapped_dek', w.wrapped_dek))
    from pm.key_wraps w
    where w.student_id = dev.student_id and w.wrap_kind = 'device' and w.device_id = dev.id
  ), '[]'::jsonb));
end;
$$;

create or replace function public.pm_record_consent(_student uuid, _purpose text, _text_version text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if _purpose not in ('sync', 'school_sharing', 'export') then return pm.err('purpose', 'Finalidad no válida.'); end if;
  if btrim(coalesce(_text_version, '')) = '' or char_length(_text_version) > 40 then
    return pm.err('version', 'Falta la versión del texto de consentimiento.');
  end if;
  if not (pm.is_owner(_student) or pm.has_perm(_student, 'can_approve')) then
    raise exception 'Solo un tutor puede registrar este consentimiento' using errcode = '42501';
  end if;
  insert into pm.consents (student_id, account_id, purpose, text_version)
  values (_student, uid, _purpose, btrim(_text_version));
  perform pm.audit(_student, 'consent_given', jsonb_build_object('purpose', _purpose, 'text_version', btrim(_text_version)));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.pm_withdraw_consent(_consent uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec pm.consents;
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  select * into rec from pm.consents c where c.id = _consent and c.account_id = auth.uid() for update;
  if not found then raise exception 'Consentimiento no encontrado' using errcode = '42501'; end if;
  if rec.withdrawn_at is null then
    update pm.consents set withdrawn_at = now() where id = rec.id;
    perform pm.audit(rec.student_id, 'consent_withdrawn', jsonb_build_object('purpose', rec.purpose));
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.pm_soft_delete_student(_student uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if not pm.is_owner(_student) then raise exception 'Solo un tutor puede borrar la ficha' using errcode = '42501'; end if;
  update pm.students set deleted_at = coalesce(deleted_at, now()) where id = _student;
  update pm.devices set revoked_at = coalesce(revoked_at, now()) where student_id = _student;
  update pm.memberships set status = 'revoked', revoked_at = coalesce(revoked_at, now()), revoked_by = auth.uid()
  where student_id = _student and status = 'active' and account_id <> auth.uid();
  perform pm.audit(_student, 'student_soft_delete', '{}'::jsonb);
  return jsonb_build_object('ok', true, 'purge_after_days', 30);
end;
$$;

create or replace function public.pm_restore_student(_student uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  gone timestamptz;
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if not pm.is_owner(_student) then raise exception 'Solo un tutor puede restaurar la ficha' using errcode = '42501'; end if;
  select deleted_at into gone from pm.students where id = _student;
  if gone is null then return jsonb_build_object('ok', true, 'restored', false); end if;
  if gone < now() - interval '30 days' then return pm.err('purged', 'Ha pasado el plazo de 30 días.'); end if;
  update pm.students set deleted_at = null where id = _student;
  perform pm.audit(_student, 'student_restore', '{}'::jsonb);
  return jsonb_build_object('ok', true, 'restored', true);
end;
$$;

create or replace function public.pm_retire_legacy(_student uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  if not pm.is_owner(_student) then raise exception 'Solo un tutor puede cerrar el vínculo anterior' using errcode = '42501'; end if;
  update pm.students set legacy_retired_at = coalesce(legacy_retired_at, now()) where id = _student and deleted_at is null;
  perform pm.audit(_student, 'legacy_retire', '{}'::jsonb);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.pm_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  return jsonb_build_object(
    'ok', true,
    'account', (
      select jsonb_build_object('id', a.id, 'kind', a.kind, 'display_name', a.display_name, 'locale', a.locale)
      from pm.accounts a where a.id = uid
    ),
    'students', coalesce((
      select jsonb_agg(jsonb_build_object(
        'student_id', s.id, 'public_code', s.public_code, 'display_name', s.display_name,
        'dek_version', s.dek_version, 'legacy_retired_at', s.legacy_retired_at,
        'membership_id', m.id, 'status', m.status, 'kind', m.kind, 'permissions', pm.flags_json(m)
      ) order by s.display_name)
      from pm.memberships m
      join pm.students s on s.id = m.student_id
      where m.account_id = uid and m.status in ('pending', 'active') and s.deleted_at is null
    ), '[]'::jsonb),
    'incoming', coalesce((
      select jsonb_agg(jsonb_build_object(
        'membership_id', m.id, 'student_id', s.id, 'student_name', s.display_name,
        'account_id', m.account_id, 'account_name', other.display_name, 'kind', m.kind, 'status', m.status
      ))
      from pm.memberships m
      join pm.students s on s.id = m.student_id and s.deleted_at is null
      join pm.accounts other on other.id = m.account_id
      where m.status = 'pending' and m.account_id <> uid and pm.has_perm(s.id, 'can_approve')
    ), '[]'::jsonb),
    'devices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'student_id', d.student_id, 'account_id', d.account_id, 'label', d.label,
        'public_key', d.public_key, 'approved_at', d.approved_at, 'revoked_at', d.revoked_at
      ))
      from pm.devices d
      where d.revoked_at is null
        and (
          d.account_id = uid
          or pm.has_perm(d.student_id, 'can_approve')
          or pm.has_perm(d.student_id, 'can_manage_devices')
        )
    ), '[]'::jsonb)
  );
end;
$$;

-- Borrado duro diferido. No se concede a la app: lo ejecuta el mantenimiento del proyecto.
create or replace function public.pm_purge_deleted_students()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  if auth.uid() is not null then
    raise exception 'Solo el mantenimiento del proyecto puede purgar fichas' using errcode = '42501';
  end if;
  delete from pm.students where deleted_at is not null and deleted_at < now() - interval '30 days';
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS. La app usa los RPC; estas políticas cubren un GRANT SELECT posterior.
-- ---------------------------------------------------------------------------
alter table pm.accounts enable row level security;
alter table pm.students enable row level security;
alter table pm.memberships enable row level security;
alter table pm.devices enable row level security;
alter table pm.link_tokens enable row level security;
alter table pm.key_wraps enable row level security;
alter table pm.sync_events enable row level security;
alter table pm.consents enable row level security;
alter table pm.audit_log enable row level security;
alter table pm.rate_limits enable row level security;

alter table pm.accounts force row level security;
alter table pm.students force row level security;
alter table pm.memberships force row level security;
alter table pm.devices force row level security;
alter table pm.link_tokens force row level security;
alter table pm.key_wraps force row level security;
alter table pm.sync_events force row level security;
alter table pm.consents force row level security;
alter table pm.audit_log force row level security;
alter table pm.rate_limits force row level security;

drop policy if exists accounts_select_own on pm.accounts;
create policy accounts_select_own on pm.accounts
  for select to authenticated using (id = (select auth.uid()));

drop policy if exists students_select_involved on pm.students;
create policy students_select_involved on pm.students
  for select to authenticated using (deleted_at is null and pm.is_involved(id));

drop policy if exists memberships_select on pm.memberships;
create policy memberships_select on pm.memberships
  for select to authenticated using (
    account_id = (select auth.uid()) or pm.has_perm(student_id, 'can_approve')
  );

drop policy if exists devices_select on pm.devices;
create policy devices_select on pm.devices
  for select to authenticated using (
    account_id = (select auth.uid())
    or pm.has_perm(student_id, 'can_approve')
    or pm.has_perm(student_id, 'can_manage_devices')
  );

drop policy if exists wraps_select on pm.key_wraps;
create policy wraps_select on pm.key_wraps
  for select to authenticated using (
    (wrap_kind = 'account' and account_id = (select auth.uid()))
    or (wrap_kind = 'recovery' and pm.is_owner(student_id))
    or (wrap_kind = 'device' and exists (
      select 1 from pm.devices d
      where d.id = device_id and d.account_id = (select auth.uid()) and d.revoked_at is null
    ))
  );

drop policy if exists events_select on pm.sync_events;
create policy events_select on pm.sync_events
  for select to authenticated using (pm.has_perm(student_id, 'can_read'));

drop policy if exists events_insert on pm.sync_events;
create policy events_insert on pm.sync_events
  for insert to authenticated with check (
    pm.has_perm(student_id, coalesce(pm.perm_for_kind(kind), ''))
    and exists (
      select 1 from pm.devices d
      join pm.students s on s.id = student_id
      where d.id = sender_device_id and d.student_id = student_id
        and d.revoked_at is null and d.approved_at is not null
        and d.account_id = (select auth.uid())
        and s.deleted_at is null and s.dek_version = dek_version
    )
  );

drop policy if exists consents_select on pm.consents;
create policy consents_select on pm.consents
  for select to authenticated using (
    account_id = (select auth.uid()) or pm.has_perm(student_id, 'can_approve')
  );

drop policy if exists audit_select on pm.audit_log;
create policy audit_select on pm.audit_log
  for select to authenticated using (
    actor_id = (select auth.uid()) or (student_id is not null and pm.has_perm(student_id, 'can_approve'))
  );

revoke all on all tables in schema pm from public, anon, authenticated;
grant select on pm.accounts, pm.students, pm.memberships, pm.key_wraps, pm.sync_events, pm.consents, pm.audit_log to authenticated;
grant select (id, account_id, student_id, label, platform, public_key, created_at, last_seen_at, approved_at, revoked_at)
  on pm.devices to authenticated;
revoke all on all sequences in schema pm from public, anon, authenticated;

revoke all on all functions in schema pm from public, anon, authenticated;
grant execute on function pm.has_perm(uuid, text) to authenticated;
grant execute on function pm.is_involved(uuid) to authenticated;
grant execute on function pm.is_owner(uuid) to authenticated;
grant execute on function pm.perm_for_kind(text) to authenticated;
grant usage on schema pm to authenticated;

do $$
declare fn text;
begin
  for fn in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'pm\_%'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
  end loop;
end $$;

grant execute on function public.pm_create_account(text, text, text) to authenticated;
grant execute on function public.pm_create_student(text) to authenticated;
grant execute on function public.pm_create_link_token(uuid, text) to authenticated;
grant execute on function public.pm_redeem_link_token(text, text, text) to authenticated;
grant execute on function public.pm_approve_device(uuid) to authenticated;
grant execute on function public.pm_revoke_device(uuid, text) to authenticated;
grant execute on function public.pm_approve_membership(uuid) to authenticated;
grant execute on function public.pm_reject_membership(uuid) to authenticated;
grant execute on function public.pm_revoke_membership(uuid, text) to authenticated;
grant execute on function public.pm_set_membership_permissions(uuid, jsonb) to authenticated;
grant execute on function public.pm_register_device(uuid, text, text) to authenticated;
grant execute on function public.pm_put_key_wrap(uuid, int, text, uuid, uuid, text) to authenticated;
grant execute on function public.pm_list_key_wraps(uuid) to authenticated;
grant execute on function public.pm_rotate_dek(uuid, int) to authenticated;
grant execute on function public.pm_push_sync_event(uuid, text, int, uuid, bigint, timestamptz, uuid, text, text) to authenticated;
grant execute on function public.pm_pull_sync_events(uuid, bigint, uuid, text, int) to authenticated;
grant execute on function public.pm_record_consent(uuid, text, text) to authenticated;
grant execute on function public.pm_withdraw_consent(uuid) to authenticated;
grant execute on function public.pm_soft_delete_student(uuid) to authenticated;
grant execute on function public.pm_restore_student(uuid) to authenticated;
grant execute on function public.pm_retire_legacy(uuid) to authenticated;
grant execute on function public.pm_overview() to authenticated;

-- La tablet del alumno no tiene correo. El secreto de un solo uso o el secreto del
-- dispositivo es la credencial; anon no tiene GRANT sobre ninguna tabla.
grant execute on function public.pm_redeem_student_device(text, text, text) to anon, authenticated;
grant execute on function public.pm_device_status(uuid, text) to anon, authenticated;
grant execute on function public.pm_push_sync_event(uuid, text, int, uuid, bigint, timestamptz, uuid, text, text) to anon;
grant execute on function public.pm_pull_sync_events(uuid, bigint, uuid, text, int) to anon;
grant execute on function public.pm_pull_device_wraps(uuid, text) to anon, authenticated;

comment on schema pm is 'Datos de cuentas vinculadas. No añadir este esquema a los Exposed schemas de la Data API.';
comment on table pm.link_tokens is 'Solo el SHA-256 del token de un uso (5 minutos).';
comment on table pm.sync_events is 'Solo carga útil cifrada. El servidor no puede leer datos del menor.';
comment on table pm.key_wraps is 'DEK envuelta para una cuenta, un dispositivo o la clave de recuperación.';

commit;
