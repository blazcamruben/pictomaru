# SQL de PICTOMARU

Hay tres piezas distintas. No son intercambiables.

| Archivo | Para qué es |
| --- | --- |
| `migrations/20261203100000_account_linking.sql` | Cuentas vinculadas. Esquema privado `pm`, permisos y funciones. Es la que hay que aplicar primero en el proyecto nuevo. |
| `migrations/20261224120000_account_reencrypt.sql` | Reescribir el historial cifrado al rotar la clave. Se aplica después de la anterior. |
| `vinculo.sql` | Transporte del vínculo antiguo `PM-…` (canal cifrado, sin cuentas). Sigue valiendo para quien no migre. |
| `schema.sql` | Borrador antiguo, no operativo. No es el esquema de las cuentas vinculadas y no debe ejecutarse como si lo fuera. |

La app no trae la dirección ni las claves del proyecto. Cómo crear el proyecto nuevo, en la UE y sin exponer el esquema `pm`, está en `docs/SUPABASE_CUENTAS.md`. Las pruebas de aislamiento se lanzan con `npm run test:sql` y no necesitan un proyecto alojado.
