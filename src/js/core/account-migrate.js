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
