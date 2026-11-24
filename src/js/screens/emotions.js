import { h, pageHeader, toast, fmtDate, confirmDialog } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth } from '../core/auth.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';
import { EMOTIONS, THERMO, STRATEGIES } from '../data/defaults.js';
import { keepAwake } from '../core/native.js';

let tab = 'sentir';
export function render(root, [t]) {
  if (t) tab = t;
  const s = store.settings, d = store.data;
  const tabs = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Secciones de emociones' });
  const body = h('div', { style: { marginTop: '14px' } });
  let stopTool = null;
  root.append(pageHeader('Emociones', 'Identificar cómo me siento y qué me ayuda'), tabs, body);
  function draw() {
    stopTool?.(); stopTool = null;
    tabs.replaceChildren(...[['sentir', '😊 Cómo me siento'], ['calma', '🌿 Calmarme'], ['diario', '📔 Mi diario']].map(([v, l]) =>
      h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === v), text: l, onclick: () => { tab = v; draw(); } })));
    body.replaceChildren();
    ({ sentir, calma, diario })[tab]();
  }
  function sentir() {
    const st = { emotion: null, level: null, need: '' };
    const emoBox = h('div', { class: 'board', style: { '--cols': Math.min(s.columns + 1, 5) } });
    const thermo = h('div', { class: 'thermo', role: 'radiogroup', 'aria-label': 'Termómetro emocional: cuánto' });
    const needs = h('div', { class: 'row' });
    const summary = h('p', { class: 'help-message', style: { fontSize: '1.4rem' }, 'aria-live': 'polite', hidden: true });
    const sentence = () => {
      const e = EMOTIONS.find(x => x.id === st.emotion);
      if (!e) return '';
      let t = e.id === 'nose' ? 'No sé cómo me siento' : 'Me siento ' + e.label.toLowerCase();
      if (st.level) t += '. ' + ({ 1: 'Estoy muy bien', 2: 'Estoy bien', 3: 'Regular', 4: 'Me siento mal', 5: 'Me siento muy mal' })[st.level];
      if (st.need) t += '. ' + st.need;
      return t;
    };
    const refresh = () => { const t = sentence(); summary.hidden = !t; summary.textContent = t; };
    EMOTIONS.forEach(e => emoBox.append(h('button', { type: 'button', class: 'picto', 'aria-pressed': 'false', 'aria-label': e.label, style: { borderColor: e.color }, onclick: ev => {
      st.emotion = e.id; emoBox.querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', String(b === ev.currentTarget)); b.style.borderWidth = b === ev.currentTarget ? '6px' : '2px'; });
      speech.speak(e.label, s); refresh(); } }, pictoImage(e), h('span', { class: 'plabel', text: e.label }))));
    THERMO.slice().reverse().forEach(t => thermo.append(h('button', { type: 'button', role: 'radio', 'aria-checked': 'false', style: { background: t.color }, onclick: ev => {
      st.level = t.level; thermo.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b === ev.currentTarget))); speech.speak(t.label, s); refresh(); } },
      h('span', { style: { fontSize: '1.5rem' }, 'aria-hidden': 'true', text: '●'.repeat(t.level) }), h('span', { text: t.label }))));
    ['Necesito un descanso', 'Necesito hablar con alguien', 'Necesito un abrazo', 'Necesito estar tranquilo', 'Necesito ayuda', 'No necesito nada'].forEach(n =>
      needs.append(h('button', { type: 'button', class: 'btn', 'aria-pressed': 'false', text: n, onclick: ev => { st.need = n; needs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === ev.currentTarget))); speech.speak(n, s); refresh(); } })));
    body.append(
      h('div', { class: 'card' }, h('h2', { text: '1. ¿Cómo me siento?' }), emoBox),
      h('div', { class: 'grid-2' }, h('div', { class: 'card' }, h('h2', { text: '2. ¿Cuánto? (termómetro)' }), thermo), h('div', { class: 'card' }, h('h2', { text: '3. ¿Qué necesito?' }), needs)),
      summary,
      h('div', { class: 'row', style: { marginTop: '14px' } },
        h('button', { type: 'button', class: 'btn big', text: '🔊 Decirlo', onclick: () => speech.speak(sentence() || 'Elige una emoción', s) }),
        h('button', { type: 'button', class: 'btn big primary', text: '💾 Guardar en mi diario', onclick: () => {
          if (!st.emotion) return toast('Elige primero una emoción.');
          d.moods.unshift({ at: new Date().toISOString(), emotion: st.emotion, level: st.level || 3, need: st.need, note: '' });
          if (d.moods.length > 3000) d.moods.length = 3000;
          store.log('emocion', st.emotion + ' ' + (st.level || 3)); store.save(); toast('Guardado en tu diario.');
          if ((st.level || 0) >= 4) { tab = 'calma'; draw(); speech.speak('Vamos a buscar algo que te ayude', s); }
        } })));
  }
  function calma() {
    const tool = h('div');
    body.append(h('div', { class: 'tiles' }, STRATEGIES.map(x => h('button', { type: 'button', class: 'tile', style: { '--c': 'var(--green)', textAlign: 'left', cursor: 'pointer' }, onclick: () => {
      speech.speak(x.text, s); store.log('estrategia', x.label);
      stopTool?.(); stopTool = null; tool.replaceChildren();
      if (x.tool === 'breathing') stopTool = breathing(tool); else if (x.tool === 'count') stopTool = count(tool);
      else tool.append(h('p', { class: 'help-message', text: x.text }));
      tool.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } }, h('span', { class: 'ti', 'aria-hidden': 'true', text: x.emoji }), h('strong', { text: x.label })))), h('div', { style: { marginTop: '16px' } }, tool));
  }
  function breathing(box) {
    const ball = h('div', { class: 'breath', 'aria-hidden': 'true' }, 'Inspira');
    const txt = h('p', { class: 'step-text', style: { textAlign: 'center' }, 'aria-live': 'polite', text: 'Inspira…' });
    let n = 0, phase = true;
    const step = () => { phase = !phase; ball.classList.toggle('in', !phase); const t = phase ? 'Suelta el aire…' : 'Coge aire…'; ball.textContent = phase ? 'Espira' : 'Inspira'; txt.textContent = t; if (++n > 16) stop(); };
    const timer = setInterval(step, 4000); keepAwake(true);
    setTimeout(step, 50);
    const stop = () => { clearInterval(timer); keepAwake(false); txt.textContent = 'Muy bien. ¿Cómo te sientes ahora?'; };
    box.append(h('div', { class: 'card' }, ball, txt, h('div', { class: 'row', style: { justifyContent: 'center' } }, h('button', { type: 'button', class: 'btn', text: 'Parar', onclick: stop }))));
    return stop;
  }
  function count(box) {
    const num = h('div', { style: { fontSize: '6rem', fontWeight: 800, textAlign: 'center' }, 'aria-live': 'polite', text: '1' });
    let n = 1;
    const timer = setInterval(() => { n++; if (n > 10) { clearInterval(timer); num.textContent = '✓'; speech.speak('Muy bien', s); return; } num.textContent = n; speech.speak(String(n), s); }, 1600);
    speech.speak('1', s);
    box.append(h('div', { class: 'card' }, num));
    return () => clearInterval(timer);
  }
  function diario() {
    const moods = d.moods;
    if (!moods.length) { body.append(h('p', { class: 'empty', text: 'Todavía no hay registros. Usa «Cómo me siento» y guarda.' })); return; }
    // Gráfico de los últimos 14 días (media del termómetro por día).
    const days = []; for (let i = 13; i >= 0; i--) { const dt = new Date(); dt.setDate(dt.getDate() - i); days.push(dt.toISOString().slice(0, 10)); }
    const byDay = Object.fromEntries(days.map(k => [k, []]));
    for (const m of moods) { const k = new Date(m.at).toISOString().slice(0, 10); if (byDay[k]) byDay[k].push(m.level); }
    const W = 700, H = 200, bw = W / days.length;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H + 30}`); svg.setAttribute('class', 'chart'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Termómetro medio de los últimos 14 días');
    days.forEach((k, i) => {
      const v = byDay[k]; if (!v.length) return;
      const avg = v.reduce((a, b) => a + b, 0) / v.length, hgt = avg / 5 * H;
      const r = document.createElementNS(svg.namespaceURI, 'rect');
      r.setAttribute('x', i * bw + 6); r.setAttribute('width', bw - 12); r.setAttribute('y', H - hgt); r.setAttribute('height', hgt); r.setAttribute('rx', 6);
      r.setAttribute('fill', THERMO[Math.round(avg) - 1].color);
      const title = document.createElementNS(svg.namespaceURI, 'title'); title.textContent = k + ': ' + avg.toFixed(1); r.append(title);
      svg.append(r);
      const tx = document.createElementNS(svg.namespaceURI, 'text');
      tx.setAttribute('x', i * bw + bw / 2); tx.setAttribute('y', H + 20); tx.setAttribute('text-anchor', 'middle'); tx.setAttribute('font-size', '14'); tx.setAttribute('fill', 'currentColor');
      tx.textContent = k.slice(8); svg.append(tx);
    });
    const counts = {}; for (const m of moods.slice(0, 200)) counts[m.emotion] = (counts[m.emotion] || 0) + 1;
    body.append(h('div', { class: 'card' }, h('h2', { text: 'Últimos 14 días' }), h('p', { class: 'muted', text: 'Altura y color = termómetro (1 muy bien · 5 muy mal)' }), svg,
      h('div', { class: 'legend' }, Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([e, n]) => { const em = EMOTIONS.find(x => x.id === e); return h('span', { text: (em?.emoji || '•') + ' ' + (em?.label || e) + ': ' + n }); }))));
    const list = h('ul', { class: 'list' });
    for (const m of moods.slice(0, 60)) {
      const em = EMOTIONS.find(x => x.id === m.emotion);
      list.append(h('li', { class: 'list-item' }, h('span', { style: { fontSize: '2rem' }, 'aria-hidden': 'true', text: em?.emoji || '•' }),
        h('div', { class: 'grow' }, h('strong', { text: (em?.label || m.emotion) + ' · ' + THERMO[m.level - 1].label }), h('div', { class: 'muted', text: fmtDate(m.at) + (m.need ? ' · ' + m.need : '') + (m.note ? ' · ' + m.note : '') })),
        auth.can('edit-content') ? h('button', { type: 'button', class: 'btn small danger', text: 'Borrar', onclick: async () => { if (await confirmDialog('Borrar registro', '¿Borrar este registro del diario?', 'Borrar', true)) { d.moods = d.moods.filter(x => x !== m); store.save(); draw(); } } }) : null));
    }
    body.append(h('div', { class: 'card' }, h('h2', { text: 'Registros' }), list));
  }
  draw();
  return () => stopTool?.();
}
