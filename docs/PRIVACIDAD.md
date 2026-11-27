# Política de privacidad de PICTOMARU

Última actualización: 27/11/2026

PICTOMARU es una aplicación de comunicación aumentativa que funciona en el propio dispositivo.

**Qué datos guarda.** Perfiles (nombre, avatar, grupo de edad), tableros y pictogramas, fotografías y grabaciones que añada la persona usuaria o su familia, agenda, rutinas, historias, registros emocionales, objetivos, observaciones, actividad de uso y ajustes. Todo se guarda **solo en el dispositivo** (IndexedDB de la app).

**Qué datos envía.** Ninguno de forma automática. PICTOMARU no tiene cuentas, servidores propios, publicidad ni analítica. Solo se conecta a Internet para:
- buscar y descargar pictogramas de ARASAAC (api.arasaac.org, static.arasaac.org) cuando se pide expresamente;
- comprobar si hay una versión nueva (api.github.com), una vez al día como máximo y desactivable en Ajustes → Acerca de. Solo se descarga información pública de la versión; no se envía ningún dato personal.

**Compartir.** Las copias de seguridad, informes y frases solo salen del dispositivo cuando la persona lo decide con «Compartir» o «Exportar». Las copias se cifran por defecto con la contraseña que elija la persona (AES-256-GCM).

**Seguridad.** El acceso a la configuración y al seguimiento se protege con PIN (guardado como hash PBKDF2). Los datos del dispositivo se pueden cifrar con una contraseña (Ajustes → Copias → Proteger los datos, AES-256-GCM). Si no se activa, quien tenga acceso técnico al dispositivo podría leerlos. Android no hace copias automáticas en la nube de PICTOMARU (`allowBackup=false`).

**Permisos.** Micrófono (solo al grabar mensajes o narraciones), notificaciones (recordatorios), vibración e Internet (pictogramas y actualizaciones). No se usan ubicación, contactos ni cámara de forma directa (las fotos se eligen con el selector del sistema).

**Menores.** La app puede ser usada por menores bajo la supervisión de su familia o profesionales. No se recogen datos para terceros.

**Borrado.** Se puede eliminar cada perfil (Perfiles) o todos los datos (Ajustes → Copias → Restablecer). Desinstalar la app elimina sus datos.

**Contacto.** Responsable: Rubén Blázquez (blazcamruben@gmail.com).
