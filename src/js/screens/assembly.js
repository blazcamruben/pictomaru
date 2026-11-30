// Asamblea del aula y herramientas de clase: día, tiempo, quién ha venido (asistencia), menú, lo que hacemos hoy,
// turnos justos, semáforo de ruido (manual o con el micrófono, sin grabar ni enviar nada) y normas con pictogramas.
import { h, pageHeader, toast, modal, field, todayKey } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth } from '../core/auth.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';
import { vibrate } from '../core/native.js';
import { requestRole } from '../main.js';
import { itemsForDate } from './agenda.js';

const DAYS = [['domingo', '☀️'], ['lunes', '1️⃣'], ['martes', '2️⃣'], ['miércoles', '3️⃣'], ['jueves', '4️⃣'], ['viernes', '5️⃣'], ['sábado', '🎈']];
export const WEATHER = [['sol', '☀️', 'Hace sol'], ['nubes', '☁️', 'Está nublado'], ['lluvia', '🌧️', 'Está lloviendo'], ['viento', '💨', 'Hace viento'], ['nieve', '❄️', 'Está nevando'], ['frio', '🥶', 'Hace frío'], ['calor', '🥵', 'Hace calor']];
export const DEFAULT_RULES = [['Escuchar al que habla', '👂', 'escuchar'], ['Levantar la mano', '✋', 'levantar la mano'], ['Hablar bajito', '🤫', 'hablar bajo'], ['Compartir', '🤝', 'compartir'], ['Recoger', '🧺', 'recoger'], ['Pedir ayuda', '🙋', 'pedir ayuda'], ['Ser amable', '💛', 'amable']];
const ATT = { presente: ['✅', 'Ha venido'], retraso: ['⏰', 'Ha llegado tarde'], ausente: ['🏠', 'No ha venido'] };
const NEXT = { '': 'presente', presente: 'ausente', ausente: 'retraso', retraso: 'presente' };
let tab = 'asamblea', dayOk = '';
const turnState = {};   // por aula: quiénes ya han tenido turno (todos salen antes de repetir)

export function render(root, [cid]) {
  const c = store.meta.classes.find(x => x.id === cid);
  if (!c) { root.append(pageHeader('Asamblea', ''), h('p', { class: 'empty', text: 'Primero crea un aula en el Panel de clase.' }), h('a', { class: 'btn primary', href: '#/class', text: 'Ir al Panel de clase' })); return; }
  const key = todayKey(), s = store.settings, say = t => speech.speak(t, s);
  const studs = store.meta.profiles.filter(p => c.students.includes(p.id));
  const area = h('div');
  const tabs = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Herramientas de clase' }, [['asamblea', '🗓️ Asamblea'], ['turnos', '🎲 Turnos'], ['ruido', '🚦 Ruido'], ['normas', '📜 Normas']].map(([id, l]) =>
    h('button', { type: 'button', role: 'tab', 'aria-selected': String(id === tab), text: l, onclick: () => { stopNoise(); tab = id; tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.textContent === l))); draw(); } })));
  // Modo proyector: pantalla completa, sin menús y con todo más grande (pizarra digital).
  const proj = () => {
    const on = !document.documentElement.classList.contains('projector');
    document.documentElement.classList.toggle('projector', on);
    if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    projBtn.textContent = on ? '✖ Salir del modo proyector' : '📽️ Modo proyector';
  };
  const projBtn = h('button', { type: 'button', class: 'btn projector-toggle', text: document.documentElement.classList.contains('projector') ? '✖ Salir del modo proyector' : '📽️ Modo proyector', onclick: proj });
  root.append(pageHeader(c.emoji + ' ' + c.name, studs.length + (studs.length === 1 ? ' alumno' : ' alumnos'), projBtn, h('a', { class: 'btn', href: '#/class', text: 'Panel de clase' })), tabs, area);
  let att = {}, noise = null;
  const loadAtt = async () => { att = {}; for (const p of studs) att[p.id] = (await store.loadProfileData(p.id)).attendance[key] || ''; };
  const dayData = () => c.days[key] || { weather: '', menu: [] };
  const saveDay = async patch => { c.days[key] = { ...dayData(), ...patch }; await store.saveClass(c); };
  const big = (title, ...kids) => h('section', { class: 'card stack', 'aria-label': title }, h('h2', { style: { fontSize: '1.6rem', margin: 0 }, text: title }), ...kids);
  const tile = (label, pic, onclick, extra = {}) => h('button', { type: 'button', class: 'picto', 'aria-label': label, onclick, ...extra }, pictoImage(pic), h('span', { class: 'plabel', text: label }));

  async function draw() {
    if (tab === 'asamblea') await drawAssembly(); else if (tab === 'turnos') await drawTurns(); else if (tab === 'ruido') drawNoise(); else drawRules();
  }

  async function drawAssembly() {
    await loadAtt();
    const now = new Date(), dow = now.getDay(), dd = dayData();
    const dateStr = now.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
    const fbDay = h('p', { class: 'feedback', role: 'status' });
    let misses = 0;
    const small = { gridTemplateColumns: 'repeat(auto-fill, minmax(min(46%, 140px), 1fr))' };
    const dayGrid = h('div', { class: 'choice-grid', style: small }, [1, 2, 3, 4, 5, 6, 0].map(n => tile(DAYS[n][0][0].toUpperCase() + DAYS[n][0].slice(1), { emoji: DAYS[n][1], kw: DAYS[n][0] }, e => {
      if (n === dow) { dayOk = key; e.currentTarget.classList.add('right'); fbDay.textContent = '¡Sí! Hoy es ' + dateStr + '.'; fbDay.className = 'feedback ok'; say('¡Sí! Hoy es ' + dateStr); vibrate(); }
      else { misses++; fbDay.className = 'feedback no'; fbDay.textContent = 'Hoy no es ' + DAYS[n][0] + '.'; say('Hoy no es ' + DAYS[n][0]);
        if (misses >= 2) { dayGrid.children[(dow + 6) % 7].classList.add('hint'); fbDay.textContent += ' Mira el que brilla.'; } }
    }, { 'data-day': n, class: 'picto' + (dayOk === key && n === dow ? ' right' : '') })));
    if (dayOk === key) { fbDay.textContent = 'Hoy es ' + dateStr + '.'; fbDay.className = 'feedback ok'; }
    const present = studs.filter(p => att[p.id] === 'presente' || att[p.id] === 'retraso').length;
    const who = h('div', { class: 'choice-grid' }, studs.map(p => {
      const st = att[p.id];
      return h('button', { type: 'button', class: 'picto' + (st === 'ausente' ? ' wrong' : st ? ' right' : ''), 'aria-label': p.name + (st ? ': ' + ATT[st][1].toLowerCase() : ': sin marcar'), onclick: async () => {
        const v = NEXT[st || ''];
        await store.updateProfileData(p.id, d => { d.attendance[key] = v; });
        say(ATT[v][1] + ' ' + p.name); draw();
      } }, pictoImage({ emoji: p.avatar }), h('span', { class: 'plabel', text: p.name + (st ? ' ' + ATT[st][0] : '') }));
    }));
    const menu = dd.menu;
    const today = itemsForDate(now);
    const summary = () => 'Hoy es ' + dateStr + '. ' + (dd.weather ? WEATHER.find(w => w[0] === dd.weather)[2] + '. ' : '') + (present ? (present === 1 ? 'Ha venido 1 compañero. ' : 'Han venido ' + present + ' compañeros. ') : '')
      + (menu.length ? 'De comer hay ' + menu.map(m => m.label.toLowerCase()).join(', ') + '. ' : '') + (today.length ? 'Hoy hacemos: ' + today.map(a => a.title.toLowerCase()).join(', ') + '.' : '');
    area.replaceChildren(
      h('div', { class: 'row', style: { margin: '12px 0' } }, h('button', { type: 'button', class: 'btn big primary', text: '🔊 Resumen de la asamblea', onclick: () => say(summary()) })),
      big('📅 ¿Qué día es hoy?', dayGrid, fbDay),
      big('🌤️ ¿Qué tiempo hace?', h('div', { class: 'choice-grid', style: small }, WEATHER.map(([id, e, t]) => tile(t, { emoji: e, kw: id === 'frio' ? 'frío' : id }, async () => { say(t); await saveDay({ weather: id }); }, { 'aria-pressed': String(dd.weather === id), class: 'picto' + (dd.weather === id ? ' right' : '') })))),
      big('🙋 ¿Quién ha venido?', h('p', { class: 'muted', text: present + ' de ' + studs.length + ' han venido. Toca a cada compañero para marcarlo (ha venido → no ha venido → ha llegado tarde).' }), who),
      big('🍽️ ¿Qué hay de comer?', menu.length ? h('div', { class: 'choice-grid' }, menu.map(m => tile(m.label, m, () => say(m.label)))) : h('p', { class: 'muted', text: 'Sin menú para hoy.' }),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', text: '✏️ Elegir menú', onclick: editMenu }))),
      big('📋 Hoy hacemos', today.length ? h('div', { class: 'choice-grid' }, today.map(a => tile(a.title + (a.time ? ' · ' + a.time : ''), a, () => say(a.title)))) : h('p', { class: 'muted', text: 'La agenda de hoy del perfil en uso (' + store.profile.name + ') está vacía.' })));
  }
  async function editMenu() {
    if (!auth.can('edit-content') && !(await requestRole('edit-content'))) return;
    const food = (store.data.board.find(b => b.id === 'comida')?.items || []).filter(i => !i.hidden);
    const cur = new Set(dayData().menu.map(m => m.label));
    const checks = food.map(i => { const x = h('input', { type: 'checkbox', value: i.id }); x.checked = cur.has(i.label); return h('label', { class: 'switch' }, x, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: i.emoji + ' ' + i.label })); });
    const other = h('input', { name: 'otros', maxlength: 120, placeholder: 'Lentejas, yogur', value: dayData().menu.filter(m => !food.some(f => f.label === m.label)).map(m => m.label).join(', ') });
    const ok = await modal('Menú de hoy', h('div', { class: 'stack' }, h('fieldset', { class: 'stack' }, h('legend', { text: 'Del tablero de comida' }), ...checks), field('Otros platos (separados por comas)', other)),
      [{ label: 'Cancelar', value: null }, { label: 'Guardar', submit: true, kind: 'primary', collect: () => 'ok' }]);
    if (!ok) return;
    const menu = [...checks.map(l => l.querySelector('input')).filter(x => x.checked).map(x => food.find(f => f.id === x.value)).map(f => ({ label: f.label, emoji: f.emoji, kw: f.kw || f.label })),
      ...other.value.split(',').map(t => t.trim()).filter(Boolean).map(t => ({ label: t, emoji: '🍽️', kw: t }))].slice(0, 6);
    await saveDay({ menu }); toast('Menú guardado.');
  }

  async function drawTurns() {
    await loadAtt();
    const anyMarked = studs.some(p => att[p.id]);
    const here = studs.filter(p => !anyMarked || att[p.id] === 'presente' || att[p.id] === 'retraso');
    const done = turnState[c.id] ||= new Set();
    for (const id of [...done]) if (!here.some(p => p.id === id)) done.delete(id);
    const cards = here.map(p => h('div', { class: 'picto' + (done.has(p.id) ? ' wrong' : ''), 'data-id': p.id, role: 'listitem', 'aria-label': p.name + (done.has(p.id) ? ', ya ha tenido turno' : '') },
      pictoImage({ emoji: p.avatar }), h('span', { class: 'plabel', text: p.name })));
    const out = h('p', { class: 'step-text', role: 'status', 'aria-live': 'assertive', text: here.length ? '¿A quién le toca?' : 'No hay nadie presente.' });
    const pick = () => {
      let left = here.filter(p => !done.has(p.id));
      if (!left.length) { done.clear(); left = here; cards.forEach(x => x.classList.remove('wrong')); }
      const chosen = left[Math.floor(Math.random() * left.length)];
      const finish = () => { cards.forEach(x => x.classList.toggle('hint', x.dataset.id === chosen.id)); done.add(chosen.id); out.textContent = 'Le toca a ' + chosen.name + ' ' + chosen.avatar; say('Le toca a ' + chosen.name); vibrate(); };
      if (s.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
      let k = 0; const iv = setInterval(() => { cards.forEach((x, i) => x.classList.toggle('hint', i === k % cards.length)); if (++k > 12) { clearInterval(iv); finish(); } }, 110);
    };
    area.replaceChildren(big('🎲 Turnos', h('p', { class: 'muted', text: anyMarked ? 'Solo entran los que han venido hoy. Todos salen una vez antes de repetir.' : 'Todos salen una vez antes de repetir. Marca quién ha venido en la Asamblea para que solo entren los presentes.' }),
      out, h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn big primary', text: '🎲 ¿A quién le toca?', disabled: !here.length, onclick: pick }),
        h('button', { type: 'button', class: 'btn', text: '↺ Empezar de nuevo', onclick: () => { done.clear(); drawTurns(); } })),
      h('div', { class: 'choice-grid', role: 'list', 'aria-label': 'Alumnos' }, cards)));
  }

  function drawNoise() {
    const LIGHTS = [['verde', '#2e9e44', 'Podemos hablar'], ['amarillo', '#f2b400', 'Hablamos bajito'], ['rojo', '#d93a2b', 'Silencio, por favor']];
    let cur = 'verde', sens = 50;
    const lamp = LIGHTS.map(([id, col]) => h('div', { 'data-light': id, style: { width: '120px', height: '120px', borderRadius: '50%', background: col, opacity: id === cur ? 1 : .18, transition: 'opacity .2s' } }));
    const label = h('p', { class: 'step-text', role: 'status', text: LIGHTS[0][2] });
    const meter = h('progress', { max: 100, value: 0, 'aria-label': 'Nivel de ruido', style: { width: '100%', height: '28px' } });
    const set = (id, speak) => { if (id === cur && !speak) return; cur = id; lamp.forEach(l => { l.style.opacity = l.dataset.light === id ? 1 : .18; }); const t = LIGHTS.find(l => l[0] === id)[2]; label.textContent = t; if (speak) say(t); };
    const micBtn = h('button', { type: 'button', class: 'btn', text: '🎤 Medir el ruido con el micrófono', onclick: async () => {
      if (noise) { stopNoise(); micBtn.textContent = '🎤 Medir el ruido con el micrófono'; return; }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const ctx = new AudioContext(), an = ctx.createAnalyser(); an.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(an);
        const buf = new Uint8Array(an.fftSize); let lastChange = 0;
        noise = { stream, ctx, iv: setInterval(() => {
          an.getByteTimeDomainData(buf); let sum = 0; for (const v of buf) sum += ((v - 128) / 128) ** 2;
          const lvl = Math.min(100, Math.round(Math.sqrt(sum / buf.length) * 100 * (0.5 + sens / 25)));
          meter.value = lvl;
          if (Date.now() - lastChange > 1500) { const id = lvl > 60 ? 'rojo' : lvl > 30 ? 'amarillo' : 'verde'; if (id !== cur) { set(id, false); lastChange = Date.now(); } }
        }, 200) };
        micBtn.textContent = '⏹️ Dejar de medir';
      } catch { toast('No se pudo usar el micrófono. Usa los botones del semáforo.', 'warn'); }
    } });
    const sensIn = h('input', { type: 'range', min: 0, max: 100, value: sens, 'aria-label': 'Sensibilidad', oninput: e => { sens = Number(e.target.value); } });
    area.replaceChildren(big('🚦 Semáforo de ruido',
      h('div', { class: 'row', style: { justifyContent: 'center', gap: '24px', background: '#222', padding: '20px', borderRadius: '24px' }, 'aria-hidden': 'true' }, lamp), label,
      h('div', { class: 'row' }, LIGHTS.map(([id, , t]) => h('button', { type: 'button', class: 'btn big', text: (id === 'verde' ? '🟢 ' : id === 'amarillo' ? '🟡 ' : '🔴 ') + t, onclick: () => set(id, true) }))),
      h('div', { class: 'stack' }, micBtn, field('Sensibilidad del micrófono', sensIn), meter,
        h('p', { class: 'muted', text: 'El micrófono solo mide el volumen en este momento: no graba, no guarda ni envía sonido.' }))));
  }
  function stopNoise() { if (!noise) return; clearInterval(noise.iv); noise.stream.getTracks().forEach(t => t.stop()); noise.ctx.close().catch(() => {}); noise = null; }

  function drawRules() {
    const rules = c.rules.length ? c.rules : DEFAULT_RULES.map(([text, emoji, kw]) => ({ text, emoji, kw }));
    area.replaceChildren(big('📜 Normas de clase', h('div', { class: 'choice-grid' }, rules.map(r => tile(r.text, r, () => say(r.text)))),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', text: '🔊 Leer todas', onclick: () => say(rules.map(r => r.text).join('. ')) }),
        h('button', { type: 'button', class: 'btn', text: '✏️ Cambiar normas', onclick: () => editRules(rules) }))));
  }
  async function editRules(rules) {
    if (!auth.can('edit-content') && !(await requestRole('edit-content'))) return;
    const ta = h('textarea', { rows: 8, name: 'normas', maxlength: 1600, 'aria-label': 'Normas' });
    ta.value = rules.map(r => r.emoji + ' ' + r.text).join('\n');
    const ok = await modal('Normas de clase', field('Una norma por línea (puedes empezar con un emoji)', ta), [{ label: 'Cancelar', value: null }, { label: 'Guardar', submit: true, kind: 'primary', collect: () => 'ok' }]);
    if (!ok) return;
    c.rules = ta.value.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 20).map(l => { const m = l.match(/^(\p{Extended_Pictographic}[\p{Extended_Pictographic}‍️]*)\s*(.*)$/u); const text = (m ? m[2] : l).slice(0, 80); return { text, emoji: m ? m[1] : '⭐', kw: text }; });
    await store.saveClass(c); toast('Normas guardadas.');
  }
  draw();
  return () => { stopNoise(); document.documentElement.classList.remove('projector'); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); };
}
