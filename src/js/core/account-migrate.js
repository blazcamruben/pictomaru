// Paso del vínculo PM-… a la clave de la cuenta. No borra el cuaderno local ni el código anterior:
// el retiro se marca cuando la persona lo confirma y la clave nueva ya está guardada.
const enc = new TextEncoder();

export async function legacyDekBytes(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('pictomaru-vinculo-v1'), iterations: 150000 },
    base, 256);
  return new Uint8Array(bits);
}

const fromB64 = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
// Abre un mensaje sellado por el vínculo v1 (v1.iv.ct) con los bytes de la misma KDF.
export async function openLegacy(dek, payload) {
  const [v, iv, ct] = String(payload).split('.');
  if (v !== 'v1' || !iv || !ct) throw new Error('formato');
  const key = await crypto.subtle.importKey('raw', dek, 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, key, fromB64(ct));
  return JSON.parse(new TextDecoder().decode(plain));
}

export function planMigration(profile) {
  const link = profile?.link;
  const hasLegacy = !!(link && typeof link.code === 'string' && link.code.startsWith('PM-'));
  return {
    keepLocal: true,
    hasLegacy,
    codeStays: hasLegacy ? link.code : '',
    retireAfterWrap: hasLegacy && !profile?.accountLink?.legacyRetired,
    accountLink: profile?.accountLink || null
  };
}

// Cuando la ficha ya usa la cuenta, o cuando se pide dejar el vínculo antiguo, esta tablet
// deja de publicar y de leer en los temas públicos de ntfy.sh. El código PM-… no se borra solo.
export function legacyStopped(profile) {
  const a = profile?.accountLink;
  if (a?.legacyRetired) return true;
  if (a?.status === 'active' && a?.studentId) return true;
  return false;
}

export function migrationStatus(profile) {
  const plan = planMigration(profile);
  const a = profile?.accountLink;
  if (legacyStopped(profile)) {
    return {
      code: 'retired',
      text: plan.hasLegacy
        ? 'Esta ficha ya no usa el vínculo antiguo. El código PM-… se queda guardado, pero esta tablet no publica ni lee en ntfy.sh.'
        : 'Esta ficha usa la cuenta vinculada. No hace falta el código PM-….'
    };
  }
  if (a?.status === 'pending') {
    return { code: 'pending', text: 'La cuenta está pedida. Hasta que la acepten, el vínculo PM-… sigue funcionando como hasta ahora.' };
  }
  if (plan.hasLegacy) {
    return { code: 'legacy', text: 'Esta ficha sigue con el vínculo PM-…. Puedes pasar a una cuenta cuando quieras. Sin cuenta, la app no cambia.' };
  }
  return { code: 'local', text: 'Esta ficha no tiene vínculo ni cuenta. Todo se queda en esta tablet.' };
}
