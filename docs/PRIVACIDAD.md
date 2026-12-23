# Política de privacidad de PICTOMARU

Última actualización: 23 de diciembre de 2026

PICTOMARU es una aplicación gratuita y de software libre (GPL-3.0) de comunicación aumentativa y alternativa con pictogramas. No tiene cuentas, publicidad, analítica ni rastreadores, y no vende ni cede datos a nadie.

**Responsable:** Rubén Blázquez · blazcamruben@gmail.com

## 1. Qué datos guarda y dónde

En el propio dispositivo (almacenamiento privado de la app) se guarda lo que la familia, el profesorado o la persona usuaria introducen: registros de dolor (qué parte, cuánto, cuándo y notas), perfiles (nombre, avatar, grupo de edad), tableros y pictogramas, fotos, vídeos y grabaciones de voz añadidos, agenda, rutinas, cuentos, registros emocionales, objetivos, observaciones, mensajes del vínculo casa-cole, actividad de uso de la app y ajustes.

Estos datos **no salen del dispositivo**, salvo en los casos de los apartados 2 y 3, que siempre los activa la persona usuaria.

## 2. Conexiones a internet

PICTOMARU funciona sin internet. Se conecta solo para lo siguiente:

- **Pictogramas de ARASAAC** (api.arasaac.org, static.arasaac.org). Al buscar un pictograma, se envía a ARASAAC la palabra buscada para recibir los resultados. No se envía nada que identifique a la persona.
- **Descargas para usar sin internet** (huggingface.co). La voz natural, el dictado por voz, el reconocimiento de objetos («Apunta y aprende») y el Asistente IA se descargan una vez, solo si se piden («Descargar todo» o cada función por separado). Solo se descargan archivos; no se envía ningún dato de la persona.
- **Vínculo casa-cole** (opcional, ntfy.sh o un servidor Supabase propio). Si se crea un vínculo entre tablets, los mensajes, tareas, partes del día, objetivos, fotos y demás contenido compartido se envían **cifrados de extremo a extremo** (AES-256-GCM). La clave solo la tienen las tablets vinculadas, mediante el código o el QR del vínculo. El servidor solo ve datos cifrados que no puede leer. ntfy.sh los borra a las 12 horas, y los adjuntos a las 3 horas. Cada tablet tiene además su propia clave (ECDH P-256) para poder retirar una tablet del vínculo.
- **Avisos con la app cerrada** (opcional, solo en Android). Si se activan, Android consulta cada 15 minutos aproximadamente el mismo servidor del vínculo para ver si hay novedades, y las descifra en la propia tablet.
- **Comprobar actualizaciones** (api.github.com, solo en la versión descargada desde GitHub; la de Google Play se actualiza desde la tienda). Se descarga información pública de la última versión. Se puede desactivar.

Como en cualquier conexión a internet, el servidor al que se conecta la app ve la dirección IP del dispositivo. PICTOMARU no la guarda ni la usa.

## 3. Compartir y exportar

Las copias de seguridad, los informes, las frases y los materiales solo salen del dispositivo cuando la persona lo decide, con «Compartir», «Exportar» o «Pasar a otra tablet». Las copias de seguridad se cifran por defecto con la contraseña que se elija (AES-256-GCM).

## 4. Permisos de Android

- **Cámara:** para escanear el QR del vínculo, para hacer fotos de los pasos de las rutinas, para «Apunta y aprende» y, si un adulto lo activa, para el control con la cara y los ojos. La imagen se analiza en el propio dispositivo y no se envía. En el control con la cara tampoco se guarda: solo se calcula hacia dónde apunta y qué gesto hace, no sirve para identificar a nadie, y un cartel avisa mientras la cámara está activa. De la calibración de la mirada se guardan en el dispositivo unos números de ajuste, sin imágenes.
- **Micrófono:** para grabar mensajes y narraciones, y para el dictado por voz. El dictado se procesa en el propio dispositivo.
- **Notificaciones:** recordatorios de la agenda y avisos del vínculo casa-cole.
- **NFC** (opcional): para escribir y leer las etiquetas que prepara un adulto. La etiqueta guarda, sin cifrar, solo qué abrir (con el nombre de la rutina o la historia) o la frase elegida. No se leen otras etiquetas ni tarjetas, salvo para comprobar que una etiqueta está libre antes de escribirla.
- **Internet:** para los usos del apartado 2.
- **Instalar actualizaciones:** solo en la versión de GitHub, para que la app pueda instalar su propia actualización cuando la persona lo confirma. La versión de Google Play no tiene este permiso.

No se usan la ubicación, los contactos ni el identificador de publicidad.

## 5. Menores

La app la usan menores bajo la supervisión de su familia o de profesionales. Las partes de configuración y seguimiento se protegen con un PIN. No se recogen datos de menores para PICTOMARU ni para terceros, no hay publicidad y no hay compras dentro de la app.

## 6. Seguridad

Los PIN se guardan como hash (PBKDF2). Los datos del dispositivo, incluidos los nombres, se pueden cifrar con una contraseña (Ajustes → Copias y descargas → Proteger los datos). Si además se activan los avisos con la app cerrada, Android guarda aparte, en el almacenamiento privado de la app, el nombre del perfil y la clave del vínculo, porque los necesita para avisar sin pedir la contraseña. Android no hace copias automáticas de PICTOMARU en la nube (`allowBackup=false`).

## 7. Conservar y borrar

Los datos se guardan hasta que se borran. Se puede eliminar cada perfil (en Perfiles) o todos los datos (en Ajustes → Copias y descargas → Restablecer). Por seguridad, la app guarda en el propio dispositivo hasta 4 copias internas, que pueden incluir perfiles eliminados hace poco; se van sustituyendo por otras más nuevas y se pueden quitar en Ajustes → Copias y descargas, o al restablecer, marcando esa opción. Desinstalar la app elimina todos sus datos del dispositivo. Lo enviado por el vínculo desaparece del servidor ntfy.sh en 12 horas como máximo. Las descargas para usar sin internet se pueden quitar desde Ajustes.

## 8. Cambios y contacto

Si esta política cambia, se actualizará la fecha de arriba y se indicará en el registro de cambios. Para cualquier duda o petición sobre privacidad, escribe a blazcamruben@gmail.com.
