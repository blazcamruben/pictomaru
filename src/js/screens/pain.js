import { h, pageHeader, toast, fmtDate, confirmDialog, promptDialog } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth } from '../core/auth.js';
import { speech } from '../core/speech.js';
import { shareText } from '../core/native.js';
import { VIEWS, SPOTS, LEVELS, KINDS, PARTS, painText } from '../data/body.js';

const NOTE = 'Esto ayuda a contarlo; no dice qué le pasa. Si el dolor es fuerte, no se pasa o te preocupa, consulta con un profesional sanitario. En una emergencia, llama al 112.';

// Señalar en un dibujo dónde duele, cuánto y cómo, y decirlo en voz alta. Al decirlo queda apuntado con fecha y hora.
export function render(root) {
  const s = store.settings, d = store.data, adult = auth.can('view-panel');
  let tab = 'decir', view = 'cuerpo', st = { spots: [], level: 0, kind: '' }, entry = null;
  const tabs = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Secciones' }), body = h('div', { style: { marginTop: '14px' } });
  root.append(pageHeader('¿Dónde me duele?', 'Toca en el dibujo dónde te duele'), adult ? tabs : '', body);
  function draw() {
    tabs.replaceChildren(...[['decir', '🤕 Señalar'], ['registro', '📋 Registro']].map(([v, l]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === v), text: l, onclick: () => { tab = v; draw(); } })));
    body.replaceChildren(); (tab === 'registro' && adult ? log : tell)();
  }
  function tell() {
    const views = h('div', { class: 'seg', role: 'group', 'aria-label': 'Dibujo' }), figBox = h('div', { class: 'pain-box' });
    const msg = h('p', { class: 'help-message', 'aria-live': 'polite', hidden: true }), after = h('p', { class: 'pain-after', hidden: true, text: '👉 Enséñaselo a un adulto.' });
    const refresh = () => { const t = painText(st); msg.hidden = !t; msg.textContent = t; };
    const drawFig = () => {
      views.replaceChildren(...Object.entries(VIEWS).map(([k, v]) => h('button', { type: 'button', 'aria-pressed': String(view === k), text: v.label, onclick: e => { view = k; drawFig(); e.isTrusted && views.children[Object.keys(VIEWS).indexOf(k)].focus(); } })));
      figBox.replaceChildren(figure(view, st.spots, (id, btn) => {
        const on = !st.spots.includes(id); st.spots = on ? [...st.spots, id] : st.spots.filter(x => x !== id);
        btn.setAttribute('aria-pressed', String(on)); if (on) speech.speak(PARTS[SPOTS[id].part][0], s); refresh();
      }));
    };
    const pick = (list, key, label) => { const box = h('div', { class: 'board', role: 'group', 'aria-label': label, style: { '--cols': 3 } }); list.forEach(([val, text, emoji]) => box.append(h('button', { type: 'button', class: 'picto pain-opt', 'aria-pressed': String(st[key] === val), onclick: e => {
      st[key] = st[key] === val ? (key === 'level' ? 0 : '') : val; box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget && st[key] === val))); if (st[key]) speech.speak(text, s); refresh(); } },
      h('span', { class: 'pimg' }, h('span', { class: 'pemoji', 'aria-hidden': 'true', text: emoji })), h('span', { class: 'plabel', text })))); return box; };
    drawFig(); refresh();
    body.append(h('div', { class: 'grid-2' }, h('div', { class: 'card stack' }, h('h2', { text: '1. ¿Dónde?' }), views, figBox),
      h('div', { class: 'stack' }, h('div', { class: 'card' }, h('h2', { text: '2. ¿Cuánto?' }), pick(LEVELS.map(([t, e], i) => [i + 1, t, e]), 'level', 'Cuánto me duele')), h('div', { class: 'card' }, h('h2', { text: '3. ¿Cómo es?' }), pick(KINDS, 'kind', 'Cómo es el dolor')))),
      h('div', { class: 'pain-say' }, msg, after, h('div', { class: 'row', style: { justifyContent: 'center' } },
        h('button', { type: 'button', class: 'btn big primary', text: '🔊 Decirlo', onclick: () => {
          const t = painText(st); if (!t) { speech.speak('Toca dónde te duele', s); return toast('Toca en el dibujo dónde te duele.'); }
          speech.speak(t, { ...s, rate: Math.min(s.rate, 0.95) }); after.hidden = false;
          // Decirlo otra vez, o corregir algo, no apunta un dolor nuevo: cambia el que se acaba de apuntar.
          const data = { spots: [...st.spots], level: st.level, kind: st.kind };
          if (entry && d.pains.includes(entry)) Object.assign(entry, data);
          else { entry = { at: new Date().toISOString(), ...data, note: '' }; d.pains.unshift(entry); if (d.pains.length > 1000) d.pains.length = 1000; store.log('dolor', t); }
          store.save(); } }),
        h('button', { type: 'button', class: 'btn big', text: '🧽 Empezar de nuevo', onclick: () => { st = { spots: [], level: 0, kind: '' }; entry = null; draw(); } }))));
  }
  function log() {
    body.append(h('p', { class: 'lock-banner', text: NOTE }));
    if (!d.pains.length) return body.append(h('p', { class: 'empty', text: 'Todavía no hay nada apuntado. Se apunta solo al pulsar «Decirlo».' }));
    const line = p => fmtDate(p.at) + ': ' + painText(p) + (p.note ? ' Nota: ' + p.note : '');
    body.append(h('div', { class: 'row', style: { marginBottom: '12px' } }, h('button', { type: 'button', class: 'btn', text: '📤 Compartir los últimos 30 días', onclick: async () => {
      const l = d.pains.filter(p => Date.now() - Date.parse(p.at) < 30 * 864e5); if (!l.length) return toast('No hay nada en los últimos 30 días.');
      const text = 'Dolor señalado por ' + store.profile.name + ' en PICTOMARU (lo que ha marcado, no es un diagnóstico):\n' + l.map(p => '• ' + line(p)).join('\n');
      try { if (!(await shareText(text))) { await navigator.clipboard.writeText(text); toast('Copiado.'); } } catch (e) { if (e?.name !== 'AbortError') toast('No se pudo compartir.', 'error'); } } })),
      h('p', { class: 'muted', text: 'El dibujo está de frente: comprueba tú si es el lado derecho o el izquierdo y apúntalo en la nota.' }),
      h('ul', { class: 'list' }, d.pains.slice(0, 100).map(p => h('li', { class: 'list-item' }, h('div', { class: 'pain-mini' }, [...new Set(p.spots.map(x => SPOTS[x].view))].map(v => figure(v, p.spots))),
        h('div', { class: 'grow' }, h('strong', { text: painText(p) }), h('div', { class: 'muted', text: fmtDate(p.at) + (p.note ? ' · 📝 ' + p.note : '') })),
        h('button', { type: 'button', class: 'btn small', text: '📝 Nota', onclick: async () => { const n = await promptDialog('Nota', 'Qué pasó, qué lado, qué se hizo…', p.note, { maxlength: 300, multiline: true }); if (n !== null) { p.note = n; store.save(); draw(); } } }),
        d.link ? h('button', { type: 'button', class: 'btn small', text: '💬 Enviar por Casa y cole', onclick: e => send(line(p), e.currentTarget) }) : '',
        h('button', { type: 'button', class: 'btn small danger', text: 'Borrar', onclick: async () => { if (await confirmDialog('Borrar registro', '¿Borrar este registro?', 'Borrar', true)) { d.pains = d.pains.filter(x => x !== p); store.save(); draw(); } } })))));
  }
  async function send(text, btn) {
    btn.disabled = true;
    try {
      const { emit, deviceName } = await import('../core/sync.js'), t = ('🤕 ' + text).slice(0, 1000), ev = await emit(store.meta.active, 'msg', { text: t, role: auth.role });
      if (ev) { d.link.msgs.push({ id: ev.id, at: ev.at, from: deviceName(), role: auth.role, text: t, mine: true }); store.save(); toast('Mensaje puesto en Casa y cole.'); }
    } catch (e) { toast(e?.message || 'No se pudo enviar.', 'error'); } finally { btn.disabled = false; }
  }
  draw();
}

// Dibujo con sus puntos. Con «onpick» son botones (sirven para el dedo, el barrido y la cara); sin él, solo la marca.
function figure(view, marked, onpick) {
  const v = VIEWS[view], box = h('div', { class: 'pain-fig', style: { aspectRatio: '240 / ' + v.h } }), pct = (n, t) => (n / t * 100) + '%';
  box.append(art(view));
  for (const [id, part, x, y, w, hh] of v.spots) {
    const on = marked.includes(id); if (!onpick && !on) continue;
    const pos = { left: pct(x, 240), top: pct(y, v.h), width: pct(w, 240), height: pct(hh, v.h) };
    box.append(onpick ? h('button', { type: 'button', class: 'pain-spot', 'data-spot': id, 'aria-label': PARTS[part][0], 'aria-pressed': String(on), style: pos, onclick: e => onpick(id, e.currentTarget) }) : h('span', { class: 'pain-spot on', style: pos }));
  }
  return box;
}
function art(view) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 240 ' + VIEWS[view].h); svg.setAttribute('aria-hidden', 'true');
  const add = (tag, a) => { const e = document.createElementNS(NS, tag); for (const [k, x] of Object.entries(a)) e.setAttribute(k, x); svg.append(e); };
  const line = (d, w = 4) => add('path', { d, class: 'pain-line', 'stroke-width': w });
  if (view === 'cara') {
    add('rect', { x: 86, y: 220, width: 68, height: 90, rx: 20, class: 'pain-skin' });
    for (const x of [28, 212]) add('ellipse', { cx: x, cy: 120, rx: 20, ry: 28, class: 'pain-skin' });
    add('ellipse', { cx: 120, cy: 126, rx: 92, ry: 118, class: 'pain-skin' }); add('path', { d: 'M32 98 Q40 6 120 6 Q200 6 208 98 Q170 50 120 52 Q70 50 32 98 Z', class: 'pain-hair' });
    for (const x of [86, 154]) { add('ellipse', { cx: x, cy: 102, rx: 17, ry: 13, class: 'pain-white' }); add('circle', { cx: x, cy: 102, r: 7, class: 'pain-dark' }); }
    line('M120 122 Q110 148 122 152'); add('path', { d: 'M82 170 Q120 162 158 170 Q156 232 120 234 Q84 232 82 170 Z', class: 'pain-mouth' }); add('path', { d: 'M88 172 Q120 166 152 172 L150 192 Q120 198 90 192 Z', class: 'pain-white' });
    for (const x of [104, 120, 136]) line('M' + x + ' 170 V194', 2);
  } else {
    for (const m of ['', 'matrix(-1 0 0 1 240 0)']) { const t = m ? { transform: m } : {};
      add('path', { d: 'M82 122 Q56 130 48 196', class: 'pain-limb', 'stroke-width': 30, ...t }); add('circle', { cx: 38, cy: 218, r: 18, class: 'pain-skin', ...t });
      add('path', { d: 'M94 238 V376', class: 'pain-limb', 'stroke-width': 38, ...t }); add('ellipse', { cx: 88, cy: 394, rx: 26, ry: 16, class: 'pain-skin', ...t }); }
    add('rect', { x: 100, y: 66, width: 40, height: 56, rx: 12, class: 'pain-skin' }); add('rect', { x: 72, y: 110, width: 96, height: 136, rx: 28, class: 'pain-shirt' }); add('rect', { x: 72, y: 204, width: 96, height: 44, rx: 18, class: 'pain-pants' });
    add('circle', { cx: 120, cy: 42, r: 36, class: 'pain-skin' });
    if (view === 'cuerpo') { add('path', { d: 'M84 40 Q86 4 120 4 Q154 4 156 40 Q140 20 120 22 Q100 20 84 40 Z', class: 'pain-hair' }); for (const x of [108, 132]) add('circle', { cx: x, cy: 44, r: 4, class: 'pain-dark' }); line('M108 58 H132'); }
    else { add('path', { d: 'M84 44 Q84 4 120 4 Q156 4 156 44 Q156 70 120 72 Q84 70 84 44 Z', class: 'pain-hair' }); line('M120 122 V196', 3); }
  }
  return svg;
}
