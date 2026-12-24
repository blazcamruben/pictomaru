# Política de privacidad de PICTOMARU

Última actualización: 24 de diciembre de 2026

PICTOMARU es una aplicación gratuita y de software libre (GPL-3.0) de comunicación aumentativa y alternativa con pictogramas. Funciona en el propio dispositivo. Crear una cuenta es opcional: sin cuenta, la app se usa como hasta ahora. No tiene publicidad, analítica ni rastreadores, y no vende ni cede datos a nadie.

**Responsable:** Rubén Blázquez · blazcamruben@gmail.com

## 1. Qué datos guarda y dónde

En el propio dispositivo (almacenamiento privado de la app) se guarda lo que la familia, el profesorado o la persona usuaria introducen: perfiles (nombre, avatar, grupo de edad), tableros y pictogramas, fotos, vídeos y grabaciones de voz añadidos, agenda, rutinas, cuentos, registros emocionales, objetivos, observaciones, mensajes del vínculo casa-cole, actividad de uso de la app y ajustes.

Estos datos **no salen del dispositivo**, salvo en los casos de los apartados 2 y 3, que siempre los activa la persona usuaria.

## 2. Conexiones a internet

PICTOMARU funciona sin internet. Se conecta solo para lo siguiente:

- **Pictogramas de ARASAAC** (api.arasaac.org, static.arasaac.org). Al buscar un pictograma, se envía a ARASAAC la palabra buscada para recibir los resultados. No se envía nada que identifique a la persona.
- **Descargas para usar sin internet** (huggingface.co). La voz natural, el dictado por voz, el reconocimiento de objetos («Apunta y aprende») y el Asistente IA se descargan una vez, solo si se piden («Descargar todo» o cada función por separado). Solo se descargan archivos; no se envía ningún dato de la persona.
- **Vínculo casa-cole** (opcional, ntfy.sh o un servidor Supabase propio). Si se crea un vínculo entre tablets, los mensajes, tareas, partes del día, objetivos, fotos y demás contenido compartido se envían **cifrados de extremo a extremo** (AES-256-GCM). La clave solo la tienen las tablets vinculadas, mediante el código o el QR del vínculo. El servidor solo ve datos cifrados que no puede leer. ntfy.sh los borra a las 12 horas, y los adjuntos a las 3 horas. Cada tablet tiene además su propia clave (ECDH P-256) para poder retirar una tablet del vínculo. El código `PM-…` sigue funcionando mientras la familia no pase esa ficha a una cuenta vinculada o no pida dejar de usar el vínculo antiguo.
- **Cuenta vinculada** (opcional). Una persona adulta (familia, profesorado o profesional) puede crear una cuenta con correo confirmado o con Google. El alumnado no necesita correo ni cuenta. La dirección del proyecto y la clave anónima las escribe la familia en la tablet; no van en el código de la app. La clave de servicio no se acepta. El segundo factor (un código de 6 cifras de una app de autenticación) también es opcional. El cuaderno, la agenda y las fotos que salen por una cuenta se cifran en la tablet antes de enviarse; el servidor guarda el resultado y no tiene la clave para leerlo. El nombre del menor no va dentro del código QR de invitación. El código QR caduca a los 5 minutos y solo sirve una vez; en el servidor se guarda su hash, no el código. Cuando la ficha ya usa la cuenta, o cuando se pide dejar el vínculo antiguo, esa ficha deja de publicar y de leer en los temas públicos de ntfy.sh.
- **Avisos con la app cerrada** (opcional, solo en Android). Si se activan, Android consulta cada 15 minutos aproximadamente el mismo servidor del vínculo para ver si hay novedades, y las descifra en la propia tablet.
- **Comprobar actualizaciones** (api.github.com, solo en la versión descargada desde GitHub; la de Google Play se actualiza desde la tienda). Se descarga información pública de la última versión. Se puede desactivar.

Como en cualquier conexión a internet, el servidor al que se conecta la app ve la dirección IP del dispositivo. PICTOMARU no la guarda ni la usa.

## 3. Compartir y exportar

Las copias de seguridad, los informes, las frases y los materiales solo salen del dispositivo cuando la persona lo decide, con «Compartir», «Exportar» o «Pasar a otra tablet». Las copias de seguridad se cifran por defecto con la contraseña que se elija (AES-256-GCM).

## 4. Permisos de Android

- **Cámara:** para escanear el QR del vínculo o de una invitación de cuenta, para hacer fotos de los pasos de las rutinas, para «Apunta y aprende» y, si un adulto lo activa, para el control con la cara y los ojos. La imagen se analiza en el propio dispositivo y no se envía. En el control con la cara tampoco se guarda: solo se calcula hacia dónde apunta y qué gesto hace, no sirve para identificar a nadie, y un cartel avisa mientras la cámara está activa. De la calibración de la mirada se guardan en el dispositivo unos números de ajuste, sin imágenes.
- **Micrófono:** para grabar mensajes y narraciones, y para el dictado por voz. El dictado se procesa en el propio dispositivo.
- **Notificaciones:** recordatorios de la agenda y avisos del vínculo casa-cole.
- **Internet:** para los usos del apartado 2.
- **Instalar actualizaciones:** solo en la versión de GitHub, para que la app pueda instalar su propia actualización cuando la persona lo confirma. La versión de Google Play no tiene este permiso.

No se usan la ubicación, los contactos ni el identificador de publicidad.

## 5. Menores

La app la usan menores bajo la supervisión de su familia o de profesionales. Las partes de configuración y seguimiento se protegen con un PIN. La ficha de un menor en una cuenta no tiene correo. Otra persona adulta solo entra si quien ya cuida la ficha acepta la solicitud, y se le puede quitar el acceso. No se recogen datos de menores para PICTOMARU ni para terceros, no hay publicidad y no hay compras dentro de la app. El proyecto de cuentas, cuando se cree, debe estar en la Unión Europea.

## 6. Seguridad

Los PIN se guardan como hash (PBKDF2). Los datos del dispositivo, incluidos los nombres, se pueden cifrar con una contraseña (Ajustes → Copias y descargas → Proteger los datos). Si además se activan los avisos con la app cerrada, Android guarda aparte, en el almacenamiento privado de la app, el nombre del perfil y la clave del vínculo, porque los necesita para avisar sin pedir la contraseña. Android no hace copias automáticas de PICTOMARU en la nube (`allowBackup=false`). En una cuenta vinculada, cada persona autorizada recibe la clave del cuaderno envuelta con su propia clave. Un código de recuperación se muestra una sola vez. Si se revoca a alguien, los envíos nuevos usan otra versión de la clave y el historial cifrado se vuelve a cifrar con esa versión. Lo que esa persona ya hubiera descifrado sigue en su dispositivo: la app lo dice al revocar. El segundo factor, si se activa, pide un código de 6 cifras al entrar.

## 7. Conservar y borrar

Los datos se guardan hasta que se borran. Se puede eliminar cada perfil (en Perfiles) o todos los datos (en Ajustes → Copias y descargas → Restablecer). Por seguridad, la app guarda en el propio dispositivo hasta 4 copias internas, que pueden incluir perfiles eliminados hace poco; se van sustituyendo por otras más nuevas y se pueden quitar en Ajustes → Copias y descargas, o al restablecer, marcando esa opción. Desinstalar la app elimina todos sus datos del dispositivo. Lo enviado por el vínculo desaparece del servidor ntfy.sh en 12 horas como máximo. Quien es titular de una ficha de cuenta puede borrar la ficha: deja de verse al momento y el mantenimiento del proyecto la elimina del servidor a los 30 días. Las descargas para usar sin internet se pueden quitar desde Ajustes.

## 8. Cambios y contacto

Si esta política cambia, se actualizará la fecha de arriba y se indicará en el registro de cambios. Para cualquier duda o petición sobre privacidad, escribe a blazcamruben@gmail.com.
