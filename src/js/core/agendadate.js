// Qué actividades tocan un día. Una actividad puede ser de uno o varios días seguidos (date, until) o repetirse por días
// de la semana (days), con principio (from), final (until) y días sueltos sin ella (skip). Los días sin cole (hides)
// quitan de la agenda las actividades de la semana que se elijan.
export const onDate = (a, key, dow) => (a.date ? key >= a.date && key <= (a.until || a.date) : a.days.includes(dow) && !(a.from && key < a.from) && !(a.until && key > a.until) && !(a.skip || []).includes(key));
export function forDate(agenda, key, dow) {
  const list = agenda.filter(a => onDate(a, key, dow)), off = new Set(list.flatMap(a => (a.date && a.hides) || []));
  return list.filter(a => a.date || !off.has(a.id));
}
export const dowOf = key => new Date(key + 'T12:00:00Z').getUTCDay();
export const addDays = (key, n) => { const d = new Date(key + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Android repite los recordatorios cada semana y no sabe de festivos ni de finales de curso. A las actividades que
// cambian en las próximas dos semanas se les pone un aviso por cada día que de verdad toca; se renueva al abrir la app.
export function reminderItems(agenda, today, span = 14) {
  const next = Array.from({ length: span }, (_, i) => addDays(today, i)), byDay = next.map(k => new Set(forDate(agenda, k, dowOf(k)).map(a => a.id)));
  return agenda.flatMap(a => {
    if (a.date) return a.until ? next.filter(k => k >= a.date && k <= a.until).map(k => ({ ...a, date: k })) : [a];
    const plain = !a.from && !a.until && !(a.skip || []).length && next.every((k, i) => !a.days.includes(dowOf(k)) || byDay[i].has(a.id));
    return plain ? [a] : next.filter((k, i) => byDay[i].has(a.id)).map(k => ({ ...a, date: k, days: [] }));
  });
}
