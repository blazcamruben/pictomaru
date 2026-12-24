// Envoltorio mínimo de IndexedDB (clave → valor). Más capacidad y robustez que localStorage.
const DB_NAME = 'pictomaru', STORE = 'kv', VERSION = 1;
let dbp = null;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB no disponible'));
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Base de datos bloqueada por otra pestaña'));
  });
  return dbp;
}
function tx(mode, fn) {
  return open().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    let result;
    Promise.resolve(fn(store)).then(r => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Transacción abortada'));
  }));
}
const wrap = req => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

// Cifrado opcional en reposo (AES-GCM). La clave solo existe en memoria tras introducir la contraseña al abrir.
// «meta» queda sin cifrar, pero con la protección activa solo contiene la sal y una prueba cifrada para validar la
// contraseña; los nombres de perfiles y aulas y el resto pasan a «meta-x», que sí va cifrado (ver store.metaWrite).
let cipherKey = null;
const PLAIN = new Set(['meta']);
// «plain»: mientras se quita la protección, lo nuevo ya se guarda sin cifrar aunque aún haga falta la clave para leer.
let plainWrites = false;
export const vaultKey = { set: k => { cipherKey = k; if (!k) plainWrites = false; }, plain: v => { plainWrites = !!v; }, get: () => cipherKey, get active() { return !!cipherKey; } };
async function enc(key, v) {
  if (!cipherKey || plainWrites || PLAIN.has(key) || v === undefined) return v;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cipherKey, new TextEncoder().encode(JSON.stringify(v)));
  return { __enc: 1, iv, ct };
}
export async function decryptValue(v, key = cipherKey) {
  if (!v || typeof v !== 'object' || v.__enc !== 1) return v;
  if (!key) throw new Error('Datos cifrados: hace falta la contraseña');
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: v.iv }, key, v.ct);
  return JSON.parse(new TextDecoder().decode(pt));
}
export async function encryptValue(v, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { __enc: 1, iv, ct: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(v))) };
}

// Las escrituras van de una en una: así, al cifrar o descifrar lo guardado, nunca se pisa un cambio más nuevo.
let last = Promise.resolve();
const queue = fn => { const r = last.then(fn); last = r.catch(() => {}); return r; };

export const db = {
  get: async key => decryptValue(await tx('readonly', s => wrap(s.get(key)))),
  set: (key, value) => queue(async () => { const v = await enc(key, value); return tx('readwrite', s => { s.put(v, key); }); }),
  getRaw: key => tx('readonly', s => wrap(s.get(key))),
  setRaw: (key, value) => tx('readwrite', s => { s.put(value, key); }),
  del: key => queue(() => tx('readwrite', s => { s.delete(key); })),
  // Sustituye un valor guardado por fn(valor) sin que otra escritura se cuele en medio. fn devuelve undefined para no tocarlo.
  convert: (key, fn) => queue(async () => { const raw = await tx('readonly', s => wrap(s.get(key))); if (raw === undefined) return; const v = await fn(raw); if (v !== undefined) await tx('readwrite', s => { s.put(v, key); }); }),
  keys: () => tx('readonly', s => wrap(s.getAllKeys())),
  // Escritura atómica de varias claves: o se guardan todas o ninguna.
  batch: (puts = {}, dels = []) => queue(async () => {
    const ready = {}; for (const [k, v] of Object.entries(puts)) ready[k] = await enc(k, v);   // cifrar antes de abrir la transacción
    return tx('readwrite', s => { for (const k of dels) s.delete(k); for (const [k, v] of Object.entries(ready)) s.put(v, k); });
  }),
};
