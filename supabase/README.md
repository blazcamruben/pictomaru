# PICTOMARU Amigos · Backend (fase 2)

Esta carpeta contiene un **borrador de esquema**, no un chat operativo.

## Principios
- Proyecto Supabase **dedicado** a PICTOMARU, separado de Copacabana y otros servicios.
- Identidad mediante Supabase Auth, sin exponer service_role al navegador.
- Contactos por invitación, aceptación expresa y bloqueo.
- Mensajes privados con Row Level Security; sin directorio público.
- Datos personales mínimos. No guardar información sanitaria o diagnósticos.

## Pendientes antes de activar
1. Revisar y probar SQL en un proyecto de pruebas aislado; añadir migraciones reversibles.
2. Crear un flujo de invitación mediante códigos de un solo uso y expiración; no exponer UUID en enlaces públicos.
3. Diseñar consentimiento, tutores y apoyos para menores y personas que los necesiten, sin eliminar su autonomía.
4. Añadir políticas de abuso, reporte, límites de mensajes, bloqueo, borrado y retención.
5. Verificar RLS con usuarios A, B, C y bloqueos, incluida la imposibilidad de alterar remitentes.
6. Crear cliente autenticado y pruebas de extremo a extremo.
7. Completar información de privacidad, seguridad y protección de datos antes del despliegue.

**No ejecutar en producción sin revisión de seguridad.**
