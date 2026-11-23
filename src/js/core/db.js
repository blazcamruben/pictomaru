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

export const db = {
  get: key => tx('readonly', s => wrap(s.get(key))),
  set: (key, value) => tx('readwrite', s => { s.put(value, key); }),
  del: key => tx('readwrite', s => { s.delete(key); }),
  keys: () => tx('readonly', s => wrap(s.getAllKeys())),
  // Escritura atómica de varias claves: o se guardan todas o ninguna.
  batch: (puts = {}, dels = []) => tx('readwrite', s => { for (const k of dels) s.delete(k); for (const [k, v] of Object.entries(puts)) s.put(v, k); }),
  all: () => tx('readonly', s => Promise.all([wrap(s.getAllKeys()), wrap(s.getAll())]).then(([k, v]) => Object.fromEntries(k.map((key, i) => [key, v[i]])))),
};
