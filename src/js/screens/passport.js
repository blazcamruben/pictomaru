// Pasaporte de comunicación: una página para quien conoce por primera vez a la persona (profesorado nuevo,
// médico, monitor de comedor): cómo se comunica, qué significan sus gestos, qué le gusta, qué le agobia y qué le calma.
import { h, toast, pageHeader, field } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth } from '../core/auth.js';
import { saveFile } from '../core/native.js';
import { makeImagePdf } from '../core/pdf.js';

export const FIELDS = [
  ['comunica', '💬 Cómo me comunico', 'Ej.: Uso PICTOMARU en la tablet. Digo algunas palabras sueltas. Señalo lo que quiero.'],
  ['si_no', '👍 Cómo digo sí y no', 'Ej.: Sí: asiento o toco 👍. No: aparto la mano o giro la cabeza.'],
  ['gestos', '🤲 Mis gestos y lo que significan', 'Ej.: Si me tapo los oídos, hay demasiado ruido. Si te llevo de la mano, quiero enseñarte algo.'],
  ['gusta', '⭐ Lo que me gusta', 'Ej.: Los trenes, los dinosaurios, la música, saltar en la cama elástica.'],
  ['agobia', '😣 Lo que me agobia', 'Ej.: Los ruidos fuertes, esperar mucho, que me toquen sin avisar, los cambios sin anticipar.'],
  ['calma', '😌 Lo que me ayuda a calmarme', 'Ej.: Un sitio tranquilo, mis auriculares, apretar mi peluche, contar hasta diez contigo.'],
  ['ayuda', '🤝 Cómo puedes ayudarme', 'Ej.: Háblame despacio y con frases cortas. Enséñame los pictogramas. Avísame antes de un cambio. Dame tiempo para responder.'],
  ['importante', '❗ Importante', 'Ej.: Lo que debe saber cualquier persona que esté conmigo (lo decide la familia).']
];

export function render(root) {
  const d = store.data, p = store.profile, canEdit = auth.can('edit-content');
  const inputs = {};
  root.append(pageHeader('Pasaporte de comunicación', 'Una página para quien me conoce por primera vez',
    h('button', { type: 'button', class: 'btn primary', text: '📄 Crear PDF', onclick: pdf })));
  root.append(h('p', { class: 'muted', text: 'Escríbelo en primera persona, con frases cortas. Se guarda solo en esta tablet; el PDF lo compartes tú con quien quieras.' }));
  const form = h('div', { class: 'card stack' });
  for (const [k, label, ph] of FIELDS) {
    const ta = h('textarea', { rows: 3, maxlength: 500, placeholder: ph, readonly: !canEdit, onchange: e => { d.passport[k] = e.target.value.trim(); store.save(); } });
    ta.value = d.passport[k] || ''; inputs[k] = ta;
    form.append(field(label, ta));
  }
  if (!canEdit) form.prepend(h('p', { class: 'muted', text: 'Para cambiarlo entra como familia, profesional o profesor.' }));
  root.append(form);

  async function pdf() {
    for (const [k] of FIELDS) d.passport[k] = inputs[k].value.trim();
    store.save();
    if (!FIELDS.some(([k]) => d.passport[k])) return toast('Rellena al menos un apartado.', 'warn');
    const page = await drawPage(p, d.passport);
    try { await saveFile('pasaporte-' + p.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-') + '.pdf', makeImagePdf([page], { title: 'Pasaporte de comunicación · ' + p.name }), 'application/pdf'); }
    catch (e) { if (!/cancel/i.test(e?.message || '')) toast('No se pudo crear el PDF.', 'error'); }
  }
}

// A4 a 150 ppp: cabecera con foto o avatar y nombre, y los apartados rellenos en dos columnas.
export async function drawPage(p, pass) {
  const W = 1240, H = 1754, M = 70, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#0f8b8d'; g.fillRect(0, 0, W, 230);
  let x = M;
  const photo = p.photo ? await store.getMedia(p.photo) : null;
  if (photo) {
    const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = photo; });
    if (img) { g.save(); g.beginPath(); g.arc(M + 75, 115, 75, 0, Math.PI * 2); g.clip(); const s = Math.max(150 / img.width, 150 / img.height); g.drawImage(img, M + 75 - img.width * s / 2, 115 - img.height * s / 2, img.width * s, img.height * s); g.restore(); x += 180; }
  } else { g.font = '120px sans-serif'; g.textBaseline = 'middle'; g.fillText(p.avatar, M, 120); x += 170; }
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  g.font = '34px sans-serif'; g.fillText('Pasaporte de comunicación', x, 95);
  g.font = 'bold 72px sans-serif'; g.fillText('Hola, soy ' + p.name, x, 180, W - x - M);
  const items = FIELDS.filter(([k]) => pass[k]);
  const colW = (W - M * 2 - 40) / 2, lineH = 46;
  const wrap = (text, width, font) => { g.font = font; const out = []; for (const para of text.split('\n')) { let line = ''; for (const w of para.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > width && line) { out.push(line); line = w; } else line = t; } out.push(line); } return out; };
  // Reparto en columnas por altura para que quepa todo.
  const blocks = items.map(([k, label]) => ({ label, lines: wrap(pass[k], colW - 36, '38px sans-serif') }));
  const hOf = b => 84 + b.lines.length * lineH + 34;
  const cols = [[], []], hs = [0, 0];
  for (const b of blocks) { const i = hs[0] <= hs[1] ? 0 : 1; cols[i].push(b); hs[i] += hOf(b); }
  const avail = H - 270 - 130, scale = Math.min(1, avail / Math.max(...hs));
  cols.forEach((col, ci) => {
    let y = 280; const cx = M + ci * (colW + 40);
    for (const b of col) {
      const bh = hOf(b) * scale;
      g.fillStyle = '#eef7f7'; g.beginPath(); g.roundRect ? g.roundRect(cx, y, colW, bh - 20, 18) : g.rect(cx, y, colW, bh - 20); g.fill();
      g.fillStyle = '#16324f'; g.font = 'bold ' + Math.round(38 * scale) + 'px sans-serif'; g.fillText(b.label, cx + 20, y + 56 * scale, colW - 40);
      g.fillStyle = '#111'; g.font = Math.round(38 * scale) + 'px sans-serif';
      b.lines.forEach((l, i) => g.fillText(l, cx + 20, y + (108 + i * lineH) * scale));
      y += bh;
    }
  });
  g.fillStyle = '#555'; g.font = '22px sans-serif'; g.textAlign = 'center';
  g.fillText('Hecho con PICTOMARU (gratis y de código abierto) · ' + new Date().toLocaleDateString('es-ES'), W / 2, H - 60);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), w: W, h: H };
}
