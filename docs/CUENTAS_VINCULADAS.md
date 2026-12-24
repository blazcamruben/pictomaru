# Cuentas vinculadas — estado de la implementación

Diseño de partida: issue 51. Esta nota dice lo que ya está en el código y lo que se cambió respecto a ese diseño. No es una copia del documento original.

## Qué está hecho

- Esquema privado `pm` en `supabase/migrations/20261203100000_account_linking.sql`. RLS forzado en todas las tablas. `anon` no puede leer ni escribir fichas. La API son funciones con `search_path` vacío.
- Quien crea la ficha es titular y puede aprobar, aunque su cuenta sea de profesorado. Quien llega invitado no recibe aprobar, revocar ni gestionar dispositivos hasta que se lo concedan. No se puede revocar al último titular.
- Invitación de un solo uso, 5 minutos, solo el hash en el servidor. Código QR `PICTOMARU2:` (sin el nombre) y código dictable en base32. Un tipo de cuenta equivocado no gasta el código. El límite de ritmo se conserva aunque el intento falle.
- Tablet del alumno sin correo: queda pendiente hasta que un tutor la aprueba. Lleva un secreto de un solo uso. `anon` solo puede llamar a esas cuatro funciones de dispositivo, no leer tablas.
- El servidor rechaza texto en claro y una versión de clave que no sea la actual. Rotar exige un envoltorio de la versión nueva.
- Al rotar, una tablet de confianza reescribe el historial cifrado con `pm_reencrypt_sync_event` (`supabase/migrations/20261224120000_account_reencrypt.sql`). El servidor no abre el contenido. Si se llama dos veces, el evento ya reescrito no se pisa.
- En la app, módulos nuevos (`account-config`, `account-crypto`, `account-link`, `account-sync`, `account-migrate`, `account-reencrypt`, `account-api`, `account-auth`) y la pantalla `#/account`. El vínculo `PM-…` no cambia de forma. El estado nuevo va en `accountLink`, separado de `link`.
- El segundo factor TOTP es opcional: se activa, se pide al entrar solo si está verificado, y se puede quitar. Sin cuenta, no aparece.
- La dirección y la clave anónima salen vacías. Sin ellas, «Seguir sin cuenta» vuelve al inicio.
- El código `PM-…` sigue valiendo para quien no ha migrado. Cuando la ficha ya tiene la cuenta activa, o cuando se pulsa «Dejar de usar el vínculo antiguo», esa tablet deja de publicar y de leer en ntfy.sh. La pantalla de Cuenta y Casa y cole dicen en qué estado está.

## Qué se corrigió del borrador

- No se deja `EXECUTE` a `PUBLIC`. Los fallos de canje devuelven un error y no deshacen el contador del límite.
- El hash del secreto de un dispositivo no se puede seleccionar.
- La clave pública no admite JSON con comillas: va como `p256.` y la clave en bruto, para no colar una clave privada.
- El código base32 no depende del desbordamiento de `bigint`, así coincide con la tablet.

## Qué queda

- El proyecto de Supabase todavía no existe. La lista para crearlo está en `docs/SUPABASE_CUENTAS.md`. En ese proyecto hay que activar el segundo factor TOTP si se quiere ofrecer; la app lo trata como opcional.
- Quitar del todo el transporte v1 (`PM-…`, ntfy.sh y `vinculo.sql`) **después** de probar en tablets Android reales que las fichas migradas sincronizan solo con la cuenta. Hasta entonces no se borra el código v1 ni se publica una versión que lo quite. Pasos previstos para ese cierre:
  1. En una tablet de familia y otra de profesorado, pasar una ficha `PM-…` a la cuenta y comprobar cuaderno, agenda y mensajes.
  2. Confirmar que, con la cuenta activa, esas tablets ya no llaman a ntfy.sh.
  3. Dejar unos días el código v1 por si alguna tablet antigua aún no ha migrado.
  4. Solo entonces, en una versión posterior y con otra revisión, retirar `sync.js` v1, los temas `pm_…` y `supabase/vinculo.sql`.

## Pruebas

- `npm run test:sql`: aislamiento, códigos caducados y repetidos, revocación, tablet, límite, inserción directa y reescritura idempotente del historial.
- `npm test`: cifrado, QR v2, conflictos de la bandeja, migración del código `PM-…`, reescritura del historial, segundo factor y cliente con respuestas simuladas.
- `tests/e2e/account_ui.py`: la pantalla sin servidor, el aviso, «Seguir sin cuenta» y que el segundo factor no aparece si no hay cuenta.
