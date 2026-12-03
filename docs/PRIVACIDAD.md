# Política de privacidad de PICTOMARU

Última actualización: 03/12/2026

PICTOMARU es una aplicación de comunicación aumentativa. Funciona en el propio dispositivo. Crear una cuenta es opcional: sin cuenta, la app se usa como hasta ahora.

**Qué datos guarda en el dispositivo.** Perfiles (nombre, avatar, grupo de edad), tableros y pictogramas, fotografías y grabaciones que añada la persona usuaria o su familia, agenda, rutinas, historias, registros emocionales, objetivos, observaciones, actividad de uso y ajustes. Se guardan en el almacenamiento local de la app (IndexedDB).

**Cuentas, solo si se activan.** Una persona adulta (familia, profesorado o profesional) puede crear una cuenta con correo confirmado o con Google. El alumnado no necesita correo ni cuenta. La dirección del proyecto y la clave anónima las escribe la familia en la tablet; no van en el código de la app. La clave de servicio no se acepta. La sesión se guarda en el dispositivo, cifrada si está activada la protección con contraseña, y no se mezcla con el código del vínculo anterior (`PM-…`).

**Cifrado.** El cuaderno, la agenda y las fotos que salen por una cuenta vinculada se cifran en la tablet antes de enviarse (AES-256-GCM). El servidor guarda el resultado y no tiene la clave para leerlo. Cada persona autorizada recibe esa clave envuelta con su propia clave. Un código de recuperación se muestra una sola vez y sirve para volver a abrir los datos en otro dispositivo; el servidor solo guarda el envoltorio. Si se revoca a alguien, los envíos nuevos usan otra versión de la clave. Lo que esa persona ya hubiera descifrado sigue en su dispositivo: la app lo dice al revocar.

**Qué puede salir del dispositivo.**
- Nada, si no se pide. No hay analítica de producto ni publicidad.
- Pictogramas de ARASAAC (api.arasaac.org, static.arasaac.org), solo cuando se buscan o se descargan.
- Comprobar si hay una versión nueva (api.github.com), como máximo una vez al día y se puede desactivar. No se envía ningún dato personal.
- Casa y cole, si se vincula con un código `PM-…`: mensajes ya cifrados a ntfy.sh (servicio público, sin cuenta de PICTOMARU) o a un Supabase que configure la familia. Sin el código no se pueden leer.
- Cuenta vinculada, si se ha configurado un proyecto: correo o identificador de la sesión, nombre de la ficha, permisos y el contenido cifrado. El nombre del menor no va dentro del código QR de invitación. El código QR caduca a los 5 minutos y solo sirve una vez; en el servidor se guarda su hash, no el código.
- La cámara solo se abre para escanear un QR. El micrófono solo al dictar o grabar. Las fotos las elige quien usa la app.

**Menores.** La app puede usarla un menor con la supervisión de su familia o de profesionales. La ficha de un menor no tiene correo. Otra persona adulta solo entra si quien ya cuida la ficha acepta la solicitud, y se le puede quitar el acceso. No se ceden datos a terceros para publicidad. El proyecto de cuentas, cuando se cree, debe estar en la Unión Europea.

**Consentimiento y borrado.** Quien es titular de la ficha puede registrar o retirar el consentimiento de sincronización, de compartir con el centro y de exportar. Puede borrar la ficha: deja de verse al momento y el mantenimiento del proyecto la elimina del servidor a los 30 días. En el dispositivo se puede borrar un perfil (Perfiles) o todos los datos (Ajustes → Copias → Restablecer). Desinstalar la app borra lo que estaba en ella. Las copias exportadas quedan fuera: hay que custodiarlas.

**Seguridad.** El acceso a la configuración y al seguimiento se protege con PIN (hash PBKDF2). Los datos del dispositivo se pueden cifrar con contraseña (Ajustes → Copias → Proteger los datos). Android no hace copias automáticas en la nube de PICTOMARU (`allowBackup=false`).

**Contacto.** Responsable: Rubén Blázquez (blazcamruben@gmail.com).
