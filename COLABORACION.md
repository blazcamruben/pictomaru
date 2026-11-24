# Colaboración Claude + Codex

## Ramas
- `main`: código integrado. Evitar commits directos de los agentes.
- `claude/development`: funciones nuevas y preparación Android a cargo de Claude.
- `codex/review-and-fixes`: revisiones, correcciones y pruebas a cargo de Codex.

## Flujo de trabajo
1. Antes de empezar, actualizar la rama desde `main` y comprobar diferencias.
2. Cada agente realiza commits solo en su rama. No usar `git push --force` ni sobrescribir el trabajo ajeno.
3. Ejecutar `npm run check && npm test (y npm run android:prepare && npm run test:e2e)` y registrar qué se ha probado realmente.
4. Abrir una pull request hacia `main` con resumen, riesgos y pruebas.
5. Revisar la pull request antes de fusionar. Resolver conflictos manualmente y repetir las pruebas.
6. Compilar APK de depuración con GitHub Actions; probar en tablet Android real antes de distribuir.

## Seguridad y accesibilidad
- Nunca subir tokens, contraseñas, datos reales de menores ni grabaciones personales.
- No habilitar mensajería real sin autenticación, consentimiento y controles de acceso verificados.
- Mantener botones grandes, lectura por voz, navegación con TalkBack y funcionamiento offline.
- No afirmar que una APK funciona si no se ha compilado y probado.

## Nota
Las ramas no aplican por sí solas reglas de protección. Configurar protección de `main` en GitHub para exigir revisión y comprobaciones antes de fusionar, si el plan y permisos lo permiten.
