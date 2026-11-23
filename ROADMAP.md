# PICTOMARU · Plan de desarrollo por fases

Estado: prototipo en desarrollo. No es una aplicación clínica ni un servicio de emergencias. No se ha probado aún en tablet Android ni se ha publicado una APK.

## Fase 1 · Comunicación accesible (en curso)
- [x] Tablero básico con voz en español
- [x] Frases y pictogramas personalizados almacenados localmente
- [x] Frases favoritas
- [ ] Evaluación de accesibilidad con usuarios y profesionales
- [ ] Integrar pictogramas ARASAAC respetando licencia y atribución
- [ ] Comprobar voces disponibles sin conexión en Android
- [ ] Importación/exportación local de perfiles

## Fase 2 · Amigos (prototipo, sin chat real)
- [x] Frases para compartir con aplicaciones externas
- [x] Crear borrador de esquema privado con autenticación prevista, solicitudes y mensajes protegidos por RLS (sin desplegar)
- [ ] Diseñar autenticación y roles (usuario, familiar, profesional)
- [x] Prototipo local de contactos, bloqueo y mensajes guardados en el dispositivo (sin red ni invitaciones reales)
- [ ] Implementar invitaciones reales, consentimiento y aceptación en servidor
- [ ] Chat privado con reglas de acceso verificadas en servidor
- [ ] Moderación, reporte, borrado y política de retención
- [ ] Protección reforzada de menores, privacidad por defecto y evaluación de riesgos
- [ ] Mensajes de voz con controles de permisos y almacenamiento

## Funciones transversales añadidas
- [x] Mi mundo: fotografías y frases personales guardadas localmente
- [x] Opciones iniciales de alto contraste, botones grandes y reducción de estímulos en Mi mundo
- [x] Historias sociales guiadas con voz (cuatro ejemplos)
- [ ] Pruebas de accesibilidad y privacidad con usuarios reales
- [ ] IA asistida con consentimiento, control del usuario y protección de datos
- [ ] Juegos cooperativos en red, voces grabadas, lugares seguros, calendario compartido y editor profesional

## Fase 3 · Agenda visual y autonomía
- [x] Agenda visual local con actividades, horarios opcionales, lectura y seguimiento
- [ ] Rutinas personalizadas de varios pasos
- [ ] Recordatorios accesibles y control del usuario
- [ ] Modo sin conexión y sincronización opcional

## Fase 4 · Juegos
- [x] Actividades iniciales con niveles manuales
- [ ] Más contenido, accesibilidad y pruebas de aprendizaje
- [ ] Progreso privado sin comparaciones competitivas

## Fase 5 · Familias y profesionales
- [ ] Perfiles y permisos por rol
- [ ] Editor de actividades y tableros
- [ ] Exportación de progreso bajo control del usuario

## Fase 6 · Android y funciones avanzadas
- [ ] Pruebas reales en Xiaomi Pad 6 Pro y otras tablets
- [ ] Compilación APK firmada y proceso de actualización
- [ ] Videollamadas accesibles
- [ ] Botón de ayuda a contactos de confianza (no sustituye 112)
- [ ] Backend seguro opcional y despliegue aislado, sin modificar otros servicios

## Criterios transversales
- Botones grandes, navegación accesible, textos claros y compatibilidad con lectores de pantalla.
- Diseño centrado en autonomía, dignidad, consentimiento y privacidad.
- Sin cuentas públicas ni chat abierto por defecto.
- No almacenar datos personales sensibles en el repositorio.
- Validar con usuarios reales antes de declarar una función lista para producción.

## Actualización: copias y tareas paso a paso
- [x] Exportación/importación local de datos seleccionados (JSON, validación básica)
- [x] Cuatro tareas guiadas con voz
- [ ] Probar restauración, límites de almacenamiento, compatibilidad Android y accesibilidad real
- [ ] Ampliar el esquema de copia a todos los módulos y añadir pruebas automatizadas

## Avances de implementación por prioridades (23 noviembre 2026)
- [x] Pantalla local de comunicación de ayuda con voz y opción de compartir; **no envía alertas automáticamente**
- [x] Diario emocional local básico con opción de borrado
- [x] Hoja y script compartidos de accesibilidad, integrados inicialmente en inicio, ayuda y emociones
- [x] Guía de requisitos Android en ANDROID.md (no hay APK)
- [ ] Aplicar accesibilidad compartida a todas las pantallas y probar con TalkBack
- [ ] Integración ARASAAC con verificación de licencia, atribución y pruebas de conexión/offline
- [ ] Perfiles individuales seguros y controles familiares/profesionales
- [ ] Grabación de voz con consentimiento y gestión local
- [ ] Simulador de vida real y pruebas de usabilidad
- [ ] Chat real solo tras auditoría de autenticación, autorización, RLS, protección de menores y consentimiento

## Desarrollo adicional
- [x] Simulador local de compras, autobús y trabajo (contenido inicial)
- [x] Editor local de actividades para profesionales/familias (sin roles ni sincronización)
- [ ] Auditoría de seguridad y pruebas de navegador, dispositivos y accesibilidad
- [ ] Backend seguro de chat real, ARASAAC, voz grabada y APK firmada: no activados

- [x] Prototipo local de grabación y reproducción de mensajes de voz con permiso del micrófono, máximo 10 segundos, 10 clips, límite de tamaño y borrado
- [ ] Probar grabación en Android/iOS y compatibilidad de formatos, almacenamiento y privacidad

- [x] Preparada configuración Capacitor y workflow de GitHub Actions para intentar compilar APK Android de depuración
- [ ] Confirmar ejecución correcta de Actions, descargar APK y probar en tablet física

- [x] Frases rápidas por contexto con voz en español
- [x] Lista local de tareas con marcado y borrado
- [ ] Pruebas de integración Android de los módulos nuevos

- [x] Modo sencillo de comunicación con ocho botones grandes y voz
- [x] Actividad voluntaria de calma sin animaciones obligatorias, con control de parada
- [ ] Validar comprensión y accesibilidad de ambas funciones con usuarios reales

- [x] Selector accesible entre dos opciones con lectura de elección
- [x] Temporizador visual de 1 a 15 minutos con pausa y aviso por voz
- [ ] Probar temporizador en segundo plano y tras bloqueo de pantalla Android (no se garantizan avisos en segundo plano)


## Avance de perfiles y publicación de contenido (23 noviembre 2026)
- [x] Pantalla local para crear, seleccionar y eliminar perfiles (sin cuentas ni autenticación).
- [x] Preferencias de columnas y velocidad de voz independientes por perfil en el comunicador.
- [ ] Separar por perfil pictogramas personalizados, favoritos, agenda, historias, actividades y copias de seguridad; realizar migración sin pérdida de datos.
- [x] Preparar publicador local de JSON con SHA-256 para paquetes de contenido.
- [x] Preparar ejemplo de Google Apps Script para leer JSON desde Drive.
- [ ] Configurar y autorizar Drive/Apps Script, resolver transporte compatible con Capacitor, probar y activar actualizaciones reales.
- [ ] Ejecutar pruebas automáticas y Android físico, corregir incidencias y generar APK firmada.
- [ ] Implementar roles y permisos reales solo después de definir backend y controles de privacidad.

## Fase Comunicación ampliada (23 noviembre 2026)
- [x] Comunicador con sugerencias locales de frases frecuentes, sin IA externa ni envío de datos.
- [x] Termómetro emocional: intensidad 1–5 y selección de necesidad de apoyo; registro local.
- [x] Acceso directo a ayuda rápida con voz y opción de compartir manualmente; no avisa a emergencias.
- [x] Accesibilidad avanzada: alto contraste, tamaño grande, reducción de animaciones, pulsación prolongada y barrido manual por teclado en tablero principal.
- [ ] Probar barrido con pulsadores reales, teclado físico y TalkBack; comprobar pulsación prolongada en diferentes dispositivos.
- [ ] Validar funciones y comprensión con personas usuarias y profesionales; no presentar como evaluación clínica.
