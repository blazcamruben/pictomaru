# Cuentas vinculadas — estado de la implementación

Diseño de partida: issue 51. Esta nota dice lo que ya está en el código y lo que se cambió respecto a ese diseño. No es una copia del documento original.

## Qué está hecho

- Esquema privado `pm` en `supabase/migrations/20261203100000_account_linking.sql`. RLS forzado en todas las tablas. `anon` no puede leer ni escribir fichas. La API son funciones con `search_path` vacío.
- Quien crea la ficha es titular y puede aprobar, aunque su cuenta sea de profesorado. Quien llega invitado no recibe aprobar, revocar ni gestionar dispositivos hasta que se lo concedan. No se puede revocar al último titular.
- Invitación de un solo uso, 5 minutos, solo el hash en el servidor. Código QR `PICTOMARU2:` (sin el nombre) y código dictable en base32. Un tipo de cuenta equivocado no gasta el código. El límite de ritmo se conserva aunque el intento falle.
- Tablet del alumno sin correo: queda pendiente hasta que un tutor la aprueba. Lleva un secreto de un solo uso. `anon` solo puede llamar a esas cuatro funciones de dispositivo, no leer tablas.
- El servidor rechaza texto en claro y una versión de clave que no sea la actual. Rotar exige un envoltorio de la versión nueva.
- En la app, módulos nuevos (`account-config`, `account-crypto`, `account-link`, `account-sync`, `account-migrate`, `account-api`, `account-auth`) y la pantalla `#/account`. El vínculo `PM-…` no cambia de forma. El estado nuevo va en `accountLink`, separado de `link`.
- La dirección y la clave anónima salen vacías. Sin ellas, «Seguir sin cuenta» vuelve al inicio.

## Qué se corrigió del borrador

- No se deja `EXECUTE` a `PUBLIC`. Los fallos de canje devuelven un error y no deshacen el contador del límite.
- El hash del secreto de un dispositivo no se puede seleccionar.
- La clave pública no admite JSON con comillas: va como `p256.` y la clave en bruto, para no colar una clave privada.
- El código base32 no depende del desbordamiento de `bigint`, así coincide con la tablet.

## Qué queda

- Reencriptar el historial al rotar la clave. Hoy los envíos nuevos exigen la versión actual; lo ya descargado no se reescribe.
- Segundo factor.
- Apagar ntfy cuando la familia confirme que ya migró. `pm_retire_legacy` solo marca la ficha; el código `PM-…` sigue funcionando hasta entonces.
- El proyecto de Supabase todavía no existe. La lista para crearlo está en `docs/SUPABASE_CUENTAS.md`.

## Pruebas

- `npm run test:sql`: aislamiento, códigos caducados y repetidos, revocación, tablet, límite e inserción directa.
- `npm test`: cifrado, QR v2, conflictos de la bandeja, migración del código `PM-…` y cliente con respuestas simuladas.
- `tests/e2e/account_ui.py`: la pantalla sin servidor, el aviso y «Seguir sin cuenta».
