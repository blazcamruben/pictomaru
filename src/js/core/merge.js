// Fusión del trabajo compartido casa-cole que llega por el vínculo: objetivos y sus registros, observaciones, tareas
// para casa, parte del día, fotos del día y avisos de «visto». Funciones puras sobre los datos del perfil, para que
// cada tablet llegue al mismo resultado aunque los eventos lleguen desordenados o repetidos.
import { normGoal, normTask, normReport, normPhoto, PLACES } from './validate.js';

const RESULT_LABEL = { 'conseguido': 'Conseguido', 'con-apoyo': 'Con apoyo', 'en-proceso': 'En proceso', 'no-conseguido': 'No conseguido' };
const PLACE_WORD = { casa: 'casa', cole: 'el cole', terapia: 'terapia' };
const MAX_REMOVED = 300;

export function markRemoved(d, id) {
  if (typeof id !== 'string' || !d.link) return;
  const r = (d.link.removed ||= []);
  if (!r.includes(id)) r.push(id.slice(0, 60));
  if (r.length > MAX_REMOVED) r.splice(0, r.length - MAX_REMOVED);
}
const removed = (d, id) => (d.link?.removed || []).includes(id);

// Devuelve un texto para avisar, o '' si no cambia nada.
export function mergeWork(d, ev) {
  const x = ev.data || {};
  switch (ev.type) {
    case 'goal': {
      if (!x.goal || typeof x.goal !== 'object' || removed(d, x.goal.id)) return '';
      const g = normGoal({ ...x.goal, logs: [] }), cur = d.goals.find(o => o.id === g.id);
      if (cur) {
        if (cur.updatedAt >= g.updatedAt) return '';
        Object.assign(cur, { title: g.title, area: g.area, notes: g.notes, criteria: g.criteria, status: g.status, updatedAt: g.updatedAt });
        return '🎯 Objetivo actualizado: ' + g.title;
      }
      if (d.goals.length >= 100) return '';
      d.goals.push(g);
      return '🎯 Nuevo objetivo compartido: ' + g.title;
    }
    case 'goal-del': {
      const n = d.goals.length; d.goals = d.goals.filter(g => g.id !== x.id); markRemoved(d, x.id);
      return d.goals.length < n ? '🎯 Se ha quitado un objetivo' : '';
    }
    case 'goal-log': {
      const g = d.goals.find(o => o.id === x.goal);
      if (!g || !x.log || typeof x.log !== 'object' || g.logs.some(l => l.id === x.log.id)) return '';
      const l = normGoal({ id: g.id, logs: [x.log] }).logs[0];
      if (l.id !== x.log.id) return '';   // sin identificador válido no se puede evitar duplicarlo
      g.logs.push(l); g.logs.sort((a, b) => a.at.localeCompare(b.at)); if (g.logs.length > 400) g.logs.splice(0, g.logs.length - 400);
      return '🎯 ' + g.title + ': ' + (RESULT_LABEL[l.result] || '') + (l.place ? ' en ' + PLACE_WORD[l.place] : '');
    }
    case 'obs': {
      const o = x.obs;
      if (!o || typeof o !== 'object' || typeof o.text !== 'string' || !o.text.trim() || d.observations.some(z => z.id === o.id) || removed(d, o.id)) return '';
      d.observations.push({ id: String(o.id).slice(0, 80), at: String(o.at || ev.at), text: o.text.slice(0, 2000), by: String(o.by || '').slice(0, 20), goal: typeof o.goal === 'string' ? o.goal.slice(0, 80) : '',
        place: PLACES.includes(o.place) ? o.place : '', who: String(o.who || ev.from || '').slice(0, 40) });
      d.observations.sort((a, b) => b.at.localeCompare(a.at)); if (d.observations.length > 500) d.observations.length = 500;
      return '📝 Observación de ' + (ev.from || 'otra tablet');
    }
    case 'task': {
      const t = normTask(x.task); if (!t || removed(d, t.id)) return '';
      const i = d.tasks.findIndex(o => o.id === t.id);
      if (i >= 0) {
        const cur = d.tasks[i]; if (cur.at >= t.at) return '';
        d.tasks[i] = { ...t, done: cur.done, doneAt: cur.doneAt, doneWho: cur.doneWho, comment: cur.comment };   // la parte «hecha» va aparte
        return '🏠 Tarea actualizada: ' + t.title;
      }
      if (d.tasks.length >= 100) return '';
      d.tasks.push({ ...t, done: false, doneAt: '', doneWho: '', comment: '' });
      return '🏠 Nueva tarea para casa: ' + t.title;
    }
    case 'task-done': {
      const t = d.tasks.find(o => o.id === x.id); if (!t || typeof x.doneAt !== 'string') return '';
      if (t.doneAt && t.doneAt >= x.doneAt) return '';
      Object.assign(t, { done: !!x.done, doneAt: x.doneAt, doneWho: String(x.doneWho || ev.from || '').slice(0, 40), comment: String(x.comment || '').slice(0, 300) });
      return x.done ? '✅ Tarea hecha: ' + t.title + (t.comment ? ' — ' + t.comment.slice(0, 60) : '') : '';
    }
    case 'task-del': {
      const n = d.tasks.length; d.tasks = d.tasks.filter(t => t.id !== x.id); markRemoved(d, x.id);
      return d.tasks.length < n ? '🏠 Se ha quitado una tarea' : '';
    }
    case 'report': {
      const r = normReport(x.report); if (!r) return '';
      const i = d.reports.findIndex(o => o.date === r.date);
      if (i >= 0) { if (d.reports[i].at >= r.at) return ''; d.reports[i] = r; }
      else { d.reports.push(r); d.reports.sort((a, b) => b.date.localeCompare(a.date)); if (d.reports.length > 90) d.reports.length = 90; }
      return '📋 Parte del día de ' + (r.who || 'el cole');
    }
    case 'photo': {
      const ph = normPhoto(x.photo); if (!ph || removed(d, ph.id) || d.photos.some(o => o.id === ph.id)) return '';
      d.photos.push(ph); d.photos.sort((a, b) => b.at.localeCompare(a.at)); if (d.photos.length > 40) d.photos.length = 40;
      return '📷 Foto del día' + (ph.caption ? ': ' + ph.caption.slice(0, 50) : '');
    }
    case 'photo-del': {
      const n = d.photos.length; d.photos = d.photos.filter(o => o.id !== x.id); markRemoved(d, x.id);
      return d.photos.length < n ? '📷 Se ha quitado una foto' : '';
    }
    case 'read': {
      if (!d.link || typeof x.upTo !== 'string' || typeof ev.device !== 'string') return '';
      const reads = (d.link.reads ||= {});
      if (!reads[ev.device] || reads[ev.device] < x.upTo) reads[ev.device] = x.upTo;
      return '';
    }
    default: return null;   // no es de trabajo compartido
  }
}

// Estado del trabajo compartido para reenviar (ntfy guarda solo 12 h): lo reciente se convierte en eventos.
export function workStateOf(d, now = Date.now()) {
  const from = new Date(now - 21 * 864e5).toISOString(), day = from.slice(0, 10);
  return {
    goals: (d.goals || []).filter(g => g.status === 'activo' || g.updatedAt >= from).map(({ logs, ...g }) => g),
    logs: (d.goals || []).flatMap(g => g.logs.filter(l => l.at >= from).map(log => ({ goal: g.id, log }))),
    obs: (d.observations || []).filter(o => o.at >= from),
    tasks: d.tasks || [],
    reports: (d.reports || []).filter(r => r.date >= day)
  };
}
export function applyWorkState(d, w, at) {
  if (!w || typeof w !== 'object') return 0;
  let n = 0;
  const run = (type, data, a = at) => { if (mergeWork(d, { type, at: a, data })) n++; };
  for (const g of Array.isArray(w.goals) ? w.goals.slice(0, 100) : []) run('goal', { goal: g });
  for (const e of Array.isArray(w.logs) ? w.logs.slice(0, 2000) : []) if (e && typeof e === 'object') run('goal-log', e);
  for (const o of Array.isArray(w.obs) ? w.obs.slice(0, 500) : []) run('obs', { obs: o });
  for (const t of Array.isArray(w.tasks) ? w.tasks.slice(0, 100) : []) {
    if (!t || typeof t !== 'object') continue;
    run('task', { task: t });
    if (t.doneAt) run('task-done', { id: t.id, done: t.done, doneAt: t.doneAt, doneWho: t.doneWho, comment: t.comment });
  }
  for (const r of Array.isArray(w.reports) ? w.reports.slice(0, 90) : []) run('report', { report: r });
  return n;
}
