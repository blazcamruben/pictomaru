// Reencriptar el historial cuando cambia la clave del cuaderno.
// El servidor no abre el contenido: esta tablet abre con la clave anterior y sella con la nueva.
import { openJson, sealJson } from './account-crypto.js';

export function staleEvents(events, currentVersion) {
  const cur = Number(currentVersion) || 1;
  return (events || []).filter(ev => ev && ev.event_id && Number(ev.dek_version) < cur);
}

export async function reencryptPayload(oldDek, newDek, payload) {
  const plain = await openJson(oldDek, payload);
  return sealJson(newDek, plain);
}

// Devuelve los eventos ya sellados con la clave nueva. Si uno ya está en la versión actual, se deja igual.
export async function reencryptEvents({ events, oldDek, newDek, currentVersion }) {
  const cur = Number(currentVersion) || 1;
  const out = [];
  for (const ev of events || []) {
    if (!ev?.event_id || typeof ev.payload !== 'string') continue;
    const ver = Number(ev.dek_version) || 1;
    if (ver >= cur) { out.push({ ...ev, skipped: true }); continue; }
    const payload = await reencryptPayload(oldDek, newDek, ev.payload);
    out.push({ ...ev, payload, dek_version: cur, from_version: ver, skipped: false });
  }
  return out;
}

export async function reencryptOutbox(outbox, oldDek, newDek, currentVersion) {
  const cur = Number(currentVersion) || 1;
  const list = Array.isArray(outbox) ? outbox : [];
  const next = [];
  for (const ev of list) {
    if (!ev || typeof ev.payload !== 'string') { next.push(ev); continue; }
    const ver = Number(ev.dekVersion || ev.dek_version) || 1;
    if (ver >= cur) { next.push(ev); continue; }
    const payload = await reencryptPayload(oldDek, newDek, ev.payload);
    next.push({ ...ev, payload, dekVersion: cur });
  }
  return next;
}

// Recorre el historial del servidor por páginas, reescribe lo antiguo y lo guarda. Repetirlo no cambia lo ya hecho.
export async function persistReencryptedHistory({ client, studentId, oldDek, newDek, currentVersion, pageSize = 100 }) {
  const cur = Number(currentVersion) || 1;
  let after = 0, rewritten = 0, skipped = 0;
  for (;;) {
    const page = await client.rpc('pm_pull_sync_events', { _student: studentId, _after: after, _limit: pageSize });
    if (page?.ok === false) return { ok: false, error: page.error || 'No se pudo leer el historial.', rewritten, skipped };
    const events = page?.events || [];
    if (!events.length) break;
    const done = await reencryptEvents({ events, oldDek, newDek, currentVersion: cur });
    for (const ev of done) {
      after = Math.max(after, Number(ev.id) || 0);
      if (ev.skipped) { skipped++; continue; }
      const saved = await client.rpc('pm_reencrypt_sync_event', {
        _student: studentId, _event_id: ev.event_id, _from_version: ev.from_version, _to_version: cur, _payload: ev.payload
      });
      if (saved?.ok === false) return { ok: false, error: saved.error || 'No se pudo guardar el historial reescrito.', rewritten, skipped };
      if (saved?.duplicate) skipped++; else rewritten++;
    }
    if (events.length < pageSize) break;
  }
  return { ok: true, rewritten, skipped };
}
