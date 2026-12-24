# Proyecto de cuentas vinculadas

La app no trae ningún proyecto. Hasta que no se escriba la dirección y la clave anónima en la tablet, la cuenta no se activa y PICTOMARU sigue funcionando sin ella.

## Qué hay que crear

1. Un proyecto **nuevo** de Supabase, en la Unión Europea (`eu-west-1` o `eu-central-1`). No reutilizar ningún otro proyecto.
2. Aplicar `supabase/migrations/20261203100000_account_linking.sql` y después `supabase/migrations/20261224120000_account_reencrypt.sql` en el editor SQL.
3. No añadir el esquema `pm` a los esquemas expuestos de la API de datos. La app solo llama a las funciones `pm_*`.
4. Activar la confirmación de correo.
5. Activar el proveedor Google, con un cliente OAuth propio, y autorizar la redirección `es.pictomaru.app://auth/callback`.
5b. El segundo factor TOTP puede dejarse disponible. En la app es opcional: nadie está obligado a activarlo.
6. En la tablet, en Cuenta, pegar `https://<proyecto>.supabase.co` y la clave **anónima**. La clave `service_role` no debe salir del proyecto ni pegarse en la app.
7. Firmar el acuerdo de encargado del tratamiento con Supabase antes de meter datos de menores.

## Qué no hace falta

- No hay que crear usuarios a mano: el alta la hace la persona adulta desde la app, después de confirmar el correo.
- No hay que programar `pg_cron`. La purga de fichas borradas hace más de 30 días es `select public.pm_purge_deleted_students();` y no está concedida a la app.
- `supabase/vinculo.sql` es el transporte antiguo del código `PM-…`. Esta migración no lo sustituye ni lo borra.
- `supabase/schema.sql` es un borrador antiguo que no forma parte de las cuentas vinculadas. No ejecutarlo como si lo fuera.

## Comprobar

En un Postgres local, sin claves: `npm run test:sql`. Tiene que pasar antes de dar el proyecto por bueno. Después, en el panel de Supabase, revisar los avisos de seguridad del proyecto nuevo.
