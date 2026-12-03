# SQL de PICTOMARU

Hay tres piezas distintas. No son intercambiables.

| Archivo | Para qué es |
| --- | --- |
| `migrations/20261203100000_account_linking.sql` | Cuentas vinculadas. Esquema privado `pm`, permisos y funciones. Es la que hay que aplicar en el proyecto nuevo. |
| `vinculo.sql` | Transporte del vínculo antiguo `PM-…` (canal cifrado, sin cuentas). Sigue valiendo para quien no migre. |
| `schema.sql` | Borrador antiguo, no operativo. No es el esquema de las cuentas vinculadas y no debe ejecutarse como si lo fuera. |

La app no trae la dirección ni las claves del proyecto. Cómo crear el proyecto nuevo, en la UE y sin exponer el esquema `pm`, está en `docs/SUPABASE_CUENTAS.md`. Las pruebas de aislamiento se lanzan con `npm run test:sql` y no necesitan un proyecto alojado.
