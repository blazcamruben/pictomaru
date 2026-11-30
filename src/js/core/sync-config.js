// Servidor del vínculo casa-cole (Supabase). La «clave pública» (anon) está pensada para ir dentro de las apps: con las
// reglas de seguridad de supabase/vinculo.sql solo permite añadir y leer mensajes de un canal concreto, y el contenido
// va cifrado en la tablet. Nunca pongas aquí la clave secreta (service_role).
export const SYNC_URL = '';
export const SYNC_KEY = '';
