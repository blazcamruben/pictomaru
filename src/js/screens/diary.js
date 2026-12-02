// Cuaderno casa-colegio: «Hoy he…» con pictogramas a partir de lo que la persona ha hecho (agenda, rutinas,
// historias, juegos, emociones), nota del colegio y mensaje de casa. Se cuenta con voz y se comparte como
// imagen o PDF generados en el propio dispositivo.
import { withMic } from '../core/dictation.js';
import { h, pageHeader, toast, todayKey, fmtDate, modal } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth, ROLES } from '../core/auth.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';
import { bundledFor } from '../core/arasaac.js';
import { saveFile } from '../core/native.js';
import { makePdf } from '../core/pdf.js';
import { requestRole } from '../main.js';
import { diaryEntries, diaryText } from '../core/diary.js';

export async function render(root, [pid]) {
  const id = pid && store.meta.profiles.some(p => p.id === pid) ? pid : store.meta.active;
  if (id !== store.meta.active && !auth.can('view-class') && !(await requestRole('view-class'))) { location.hash = '#/diary'; return; }
  const meta = store.meta.profiles.find(p => p.id === id);
  let key = todayKey();
  const body = h('div');
  const dateIn = h('input', { type: 'date', value: key, max: key, 'aria-label': 'Día', onchange: e => { if (e.target.value) { key = e.target.value; draw(); } } });
  const ago = n => { const x = new Date(); x.setDate(x.getDate() - n); return todayKey(x); };
  root.append(pageHeader('📒 Cuaderno · ' + meta.name, 'Lo que he hecho, contado con pictogramas',
    h('button', { type: 'button', class: 'btn', text: 'Hoy', onclick: () => { key = ago(0); dateIn.value = key; draw(); } }),
    h('button', { type: 'button', class: 'btn', text: 'Ayer', onclick: () => { key = ago(1); dateIn.value = key; draw(); } }), dateIn), body);

  async function draw() {
    const d = await store.loadProfileData(id);
    const entries = diaryEntries(d, key), e = d.diary[key] || { note: '', home: '' };
    const text = diaryText(key, entries);
    body.replaceChildren(
      h('div', { class: 'row', style: { marginBottom: '12px' } },
        h('button', { type: 'button', class: 'btn big primary', text: '🔊 Contar mi día', onclick: () => speech.speak(text + (e.home ? ' Mensaje de casa: ' + e.home : ''), store.settings) }),
        h('button', { type: 'button', class: 'btn', text: '🖼️ Compartir imagen', onclick: () => shareImage(entries, e).catch(fail) }),
        h('button', { type: 'button', class: 'btn', text: '📄 PDF', onclick: () => sharePdf(text, entries, e).catch(fail) })),
      entries.length ? h('div', { class: 'choice-grid', role: 'list', 'aria-label': 'Lo que he hecho' }, entries.map(x => h('button', { type: 'button', class: 'picto', role: 'listitem', 'aria-label': x.label,
        onclick: () => speech.speak(x.label, store.settings) }, pictoImage(x), h('span', { class: 'plabel', text: x.label }))))
        : h('p', { class: 'empty', text: 'Todavía no hay nada registrado este día. Marca actividades en la agenda, termina rutinas o di cómo te sientes.' }),
      noteCard('note', '📝 Nota del colegio o del centro', e),
      noteCard('home', '🏡 Mensaje de casa', e));
  }
  function noteCard(field, title, e) {
    const val = e[field] || '';
    return h('div', { class: 'card stack', style: { marginTop: '14px' } }, h('h2', { text: title }),
      val ? h('p', { style: { fontSize: '1.15rem', whiteSpace: 'pre-wrap' }, text: val }) : h('p', { class: 'muted', text: 'Sin mensaje.' }),
      field === 'note' && e.by ? h('small', { class: 'muted', text: 'Escrita por: ' + (ROLES[e.by]?.label || e.by) + ' · ' + fmtDate(e.at) }) : null,
      h('div', { class: 'row' },
        val ? h('button', { type: 'button', class: 'btn small', text: '🔊 Leer', onclick: () => speech.speak(val, store.settings) }) : null,
        h('button', { type: 'button', class: 'btn small', text: val ? '✏️ Cambiar' : '✏️ Escribir', onclick: () => edit(field, title, val) })));
  }
  async function edit(field, title, val) {
    if (!auth.can('add-observation') && !(await requestRole('add-observation'))) return;
    const ta = h('textarea', { rows: 4, maxlength: field === 'note' ? 1000 : 500, name: field, 'aria-label': title });
    ta.value = val;
    const ok = await modal(title, withMic(ta), [{ label: 'Cancelar', value: null }, { label: 'Guardar', submit: true, kind: 'primary', collect: () => 'ok' }]);
    if (!ok) return;
    await store.updateProfileData(id, d => { const cur = d.diary[key] || { note: '', home: '', by: '', at: new Date().toISOString() }; cur[field] = ta.value.trim().slice(0, 1000);
      if (field === 'note') { cur.by = auth.role; cur.at = new Date().toISOString(); } cur[field + 'At'] = new Date().toISOString(); d.diary[key] = cur; });
    // Vínculo casa-cole: la nota llega también a las demás tablets del alumno.
    import('../core/sync.js').then(m => m.emit(id, 'diary', { date: key, field, text: ta.value.trim().slice(0, 1000), by: auth.role, role: auth.role })).then(sent => sent && toast('Guardado y enviado a las tablets vinculadas.')).catch(() => {});
    toast('Guardado en el cuaderno.'); draw();
  }
  const fail = err => { if (!/cancel/i.test(err?.message || '')) { console.warn(err); toast('No se pudo compartir.', 'error'); } };
  const fname = ext => 'cuaderno-' + meta.name.replace(/[^\w-]+/g, '_') + '-' + key + '.' + ext;
  async function sharePdf(text, entries, e) {
    const blocks = [{ text: 'Cuaderno de ' + meta.name, style: 'h1' }, { text: new Date(key + 'T12:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), style: 'small' },
      { text: text, style: 'p' }, { text: 'Lo que he hecho', style: 'h2' }, ...entries.map(x => ({ text: '• ' + x.label, style: 'p' }))];
    if (e.note) blocks.push({ text: 'Nota del colegio', style: 'h2' }, { text: e.note, style: 'p' });
    if (e.home) blocks.push({ text: 'Mensaje de casa', style: 'h2' }, { text: e.home, style: 'p' });
    await saveFile(fname('pdf'), makePdf(blocks, { title: 'Cuaderno ' + meta.name, footer: 'PICTOMARU · Cuaderno de ' + meta.name }), 'application/pdf');
  }
  // Imagen con los pictogramas (se ve en cualquier móvil sin instalar nada).
  async function shareImage(entries, e) {
    const W = 1080, cols = 4, cell = W / cols, pad = 40, rows = Math.max(1, Math.ceil(entries.length / cols));
    const ctx0 = document.createElement('canvas').getContext('2d');
    const wrap = (t, font, max) => { ctx0.font = font; const out = []; let line = ''; for (const w of t.split(/\s+/)) { const tryL = line ? line + ' ' + w : w; if (ctx0.measureText(tryL).width > max && line) { out.push(line); line = w; } else line = tryL; } if (line) out.push(line); return out; };
    const notes = [];
    if (e.note) notes.push(['📝 Nota del colegio', wrap(e.note, '30px sans-serif', W - pad * 2)]);
    if (e.home) notes.push(['🏡 Mensaje de casa', wrap(e.home, '30px sans-serif', W - pad * 2)]);
    const H = 170 + rows * (cell + 30) + notes.reduce((a, [, l]) => a + 70 + l.length * 40, 0) + 60;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#0fb5b9'; g.fillRect(0, 0, W, 130);
    g.fillStyle = '#ffffff'; g.font = 'bold 52px sans-serif'; g.textBaseline = 'middle';
    g.fillText((key === todayKey() ? 'Hoy he…' : 'He hecho…') + '  ' + meta.name, pad, 55);
    g.font = '28px sans-serif'; g.fillText(new Date(key + 'T12:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }), pad, 105);
    const load = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
    for (let i = 0; i < entries.length; i++) {
      const x = (i % cols) * cell, y = 160 + Math.floor(i / cols) * (cell + 30), it = entries[i];
      g.strokeStyle = '#d7dee3'; g.lineWidth = 3; g.strokeRect(x + 10, y, cell - 20, cell + 20);
      const src = it.img ? await store.getMedia(it.img) : bundledFor(it.kw);
      const im = src ? await load(src) : null;
      if (im) { const s = Math.min(170 / im.width, 170 / im.height); g.drawImage(im, x + (cell - im.width * s) / 2, y + 15 + (170 - im.height * s) / 2, im.width * s, im.height * s); }
      else { g.font = '120px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#000'; g.fillText(it.emoji, x + cell / 2, y + 100); g.textAlign = 'left'; }
      g.fillStyle = '#111'; g.font = 'bold 24px sans-serif'; g.textAlign = 'center';
      wrap(it.label, 'bold 24px sans-serif', cell - 36).slice(0, 2).forEach((l, k) => g.fillText(l, x + cell / 2, y + 210 + k * 28));
      g.textAlign = 'left';
    }
    if (!entries.length) { g.fillStyle = '#555'; g.font = '30px sans-serif'; g.fillText('Sin actividades registradas.', pad, 220); }
    let y = 160 + rows * (cell + 30) + 30;
    for (const [t, lines] of notes) {
      g.fillStyle = '#0b4a83'; g.font = 'bold 34px sans-serif'; g.fillText(t, pad, y); y += 50;
      g.fillStyle = '#111'; g.font = '30px sans-serif'; for (const l of lines) { g.fillText(l, pad, y); y += 40; } y += 20;
    }
    g.fillStyle = '#777'; g.font = '20px sans-serif'; g.fillText('PICTOMARU · Pictogramas: ARASAAC (CC BY-NC-SA), Gobierno de Aragón', pad, H - 25);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    await saveFile(fname('png'), new Uint8Array(await blob.arrayBuffer()), 'image/png');
  }
  draw();
}
