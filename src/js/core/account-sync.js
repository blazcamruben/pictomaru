// Bandeja de la sincronización v2. No tira cambios sin enviar: al llegar al tope se rechaza el nuevo.
export const SOFT_CAP = 200;
export const HARD_CAP = 2000;

// Reloj híbrido: primero la hora, luego el dispositivo y el número de orden. A igualdad total, gana la baja.
export function compareHybrid(a, b) {
  const ta = Date.parse(a?.at) || 0, tb = Date.parse(b?.at) || 0;
  if (ta !== tb) return ta < tb ? -1 : 1;
  const da = String(a?.deviceId || ''), db = String(b?.deviceId || '');
  if (da !== db) return da < db ? -1 : 1;
  const sa = Number(a?.seq) || 0, sb = Number(b?.seq) || 0;
  if (sa !== sb) return sa < sb ? -1 : 1;
  if (!!a?.tombstone !== !!b?.tombstone) return a.tombstone ? 1 : -1;
  return 0;
}

export function applyRemote(local, remote) {
  const out = { ...local };
  for (const ev of remote || []) {
    if (!ev?.id) continue;
    const cur = out[ev.id];
    if (!cur || compareHybrid(cur, ev) < 0) out[ev.id] = ev;
  }
  return out;
}

export function enqueue(outbox, event) {
  const list = Array.isArray(outbox) ? outbox : [];
  if (list.length >= HARD_CAP) return { outbox: list.slice(), accepted: false, overflow: true };
  const next = list.concat(event);
  return { outbox: next, accepted: true, overflow: next.length >= SOFT_CAP };
}
