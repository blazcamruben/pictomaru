// Editor reutilizable de pictogramas: texto, emoji, imagen ARASAAC, foto propia y mensaje grabado.
import { h, field, toast, resizeImage } from './ui.js';
import { store } from './store.js';
import { pictoImage } from './picto.js';
import * as arasaac from './arasaac.js';
import { speech } from './speech.js';
import { isAudioDataURL } from './validate.js';
import { POS } from '../data/defaults.js';

const EMOJIS = ['💬', '⭐', '❤️', '👍', '👎', '🙂', '😊', '😢', '😠', '😴', '🍽️', '💧', '🚽', '🏠', '🏫', '🚗', '🚌', '🎵', '📺', '🎮', '📖', '🖍️', '⚽', '🧸', '🐶', '🐱', '🍎', '🍪', '🥛', '🛁', '🛏️', '👕', '🧼', '🪥', '💊', '🏥', '🛒', '🌳', '☀️', '🌧️', '🎂', '🎁', '📞', '👪', '🧑‍🤝‍🧑', '🙋', '🆘', '⏰', '✅', '❓'];

export function pictoEditor(initial = {}, { title = 'Pictograma', withText = true, withAudio = true, withSeconds = false, extra = null, labelMax = 40, labelText = 'Nombre', withGrammar = false, withPin = false } = {}) {
  const st = { label: '', text: '', emoji: '💬', kw: '', img: '', audio: '', seconds: 0, pos: '', level: 1, pinned: false, ...initial };
  return new Promise(resolve => {
    const dlg = h('dialog', { class: 'modal', 'aria-labelledby': 'ed-title' });
    const preview = h('div', { class: 'preview-img' });
    const refreshPreview = () => preview.replaceChildren(pictoImage(st, { alt: 'Vista previa' }));
    refreshPreview();
    const label = labelMax > 60 ? h('textarea', { maxlength: labelMax, required: true, name: 'label', rows: 3 }) : h('input', { maxlength: labelMax, required: true, value: st.label, name: 'label', autocomplete: 'off' });
    label.value = st.label;
    const text = h('input', { maxlength: 200, value: st.text, name: 'text', autocomplete: 'off', placeholder: 'Igual que el nombre' });
    const seconds = h('input', { type: 'number', min: 0, max: 120, value: Math.round((st.seconds || 0) / 60 * 10) / 10, name: 'sec', inputmode: 'decimal' });
    const emojiRow = h('div', { class: 'emoji-pick', role: 'group', 'aria-label': 'Emoji' }, EMOJIS.map(e => h('button', { type: 'button', text: e, 'aria-pressed': String(st.emoji === e), 'aria-label': 'Emoji ' + e,
      onclick: ev => { st.emoji = e; st.kw = ''; emojiRow.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === ev.currentTarget))); refreshPreview(); } })));
    const status = h('p', { class: 'muted', role: 'status' });
    // Tipo de palabra (color Fitzgerald) y nivel de lenguaje progresivo.
    const posSel = h('select', { name: 'pos' }, h('option', { value: '', text: '— Sin tipo —' }), Object.entries(POS).map(([k, v]) => h('option', { value: k, text: v.label })));
    posSel.value = st.pos || '';
    const lvlSel = h('select', { name: 'lvl' }, [0, 1, 2, 3, 4, 5].map(n => h('option', { value: n, text: 'Nivel ' + n + (n === 0 ? ' (siempre visible)' : '') })));
    lvlSel.value = String(st.level || 1);
    const pin = h('input', { type: 'checkbox', name: 'pin' }); pin.checked = !!st.pinned;
    const rateSel = h('select', { name: 'rate' }, [[0, 'Como el perfil'], [0.6, 'Muy despacio'], [0.8, 'Despacio'], [1.2, 'Rápido']].map(([v, l]) => h('option', { value: v, text: l })));
    rateSel.value = String(st.rate || 0);
    const grammar = withGrammar ? h('div', { class: 'form-grid' }, field('Velocidad de voz de este pictograma', rateSel),
      field('Tipo de palabra (color)', posSel), field('Visible desde', lvlSel, 'Lenguaje progresivo: se muestra cuando el perfil llega a este nivel, sin mover los demás.'),
      withPin ? h('label', { class: 'switch' }, pin, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: 'Fijar en la barra núcleo' })) : null) : null;

    // Búsqueda ARASAAC
    const q = h('input', { type: 'search', placeholder: 'Buscar pictograma ARASAAC…', 'aria-label': 'Buscar pictograma ARASAAC', maxlength: 60 });
    const results = h('div', { class: 'picker' });
    const doSearch = async () => {
      const term = q.value.trim() || label.value.trim();
      if (!term) return;
      status.textContent = 'Buscando…'; results.replaceChildren();
      try {
        const items = await arasaac.search(term);
        status.textContent = items.length ? items.length + ' resultados. Toca uno para usarlo.' : 'Sin resultados.';
        for (const it of items) results.append(h('button', { type: 'button', 'aria-label': 'Usar pictograma ' + it.label, onclick: async () => {
          status.textContent = 'Descargando para usarlo sin conexión…';
          try { st.img = await arasaac.download(it.id); st.kw = term; if (!label.value) label.value = it.label; refreshPreview(); status.textContent = 'Pictograma guardado en este perfil.'; }
          catch { status.textContent = 'No se pudo descargar el pictograma.'; }
        } }, h('img', { src: it.thumb, alt: '', width: 72, height: 72, loading: 'lazy' }), h('span', { text: it.label })));
      } catch { status.textContent = 'Búsqueda no disponible sin conexión. Puedes usar una foto o un emoji.'; }
    };
    // Foto
    const photo = h('input', { type: 'file', accept: 'image/*', class: 'visually-hidden', id: 'ed-photo' });
    photo.onchange = async () => {
      const f = photo.files[0]; if (!f) return;
      try { st.img = await store.putMedia(await resizeImage(f), 'img'); refreshPreview(); status.textContent = 'Foto añadida.'; }
      catch (e) { status.textContent = 'No se pudo usar la imagen: ' + e.message; }
    };
    // Grabación de voz propia
    let rec = null, chunks = [], streamRef = null, recTimer = null;
    const recBtn = h('button', { type: 'button', class: 'btn', text: st.audio ? '🎙️ Volver a grabar' : '🎙️ Grabar mensaje' });
    const playBtn = h('button', { type: 'button', class: 'btn', text: '▶ Escuchar grabación', hidden: !st.audio, onclick: async () => { const a = await store.getMedia(st.audio); if (a) speech.play(a); } });
    const delAudio = h('button', { type: 'button', class: 'btn ghost', text: 'Quitar grabación', hidden: !st.audio, onclick: () => { st.audio = ''; playBtn.hidden = delAudio.hidden = true; recBtn.textContent = '🎙️ Grabar mensaje'; } });
    const stopRec = () => { try { rec?.state === 'recording' && rec.stop(); } catch { /* nada */ } clearTimeout(recTimer); };
    recBtn.onclick = async () => {
      if (rec?.state === 'recording') return stopRec();
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { status.textContent = 'La grabación no está disponible en este dispositivo.'; return; }
      try {
        streamRef = await navigator.mediaDevices.getUserMedia({ audio: true });
        chunks = []; rec = new MediaRecorder(streamRef);
        rec.ondataavailable = e => e.data.size && chunks.push(e.data);
        rec.onstop = async () => {
          streamRef.getTracks().forEach(t => t.stop());
          const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          const dataURL = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
          const clean = String(dataURL).replace(/;codecs=[^;,]+/, '');
          if (!isAudioDataURL(clean)) { status.textContent = 'Formato de audio no compatible o grabación demasiado larga.'; recBtn.textContent = '🎙️ Grabar mensaje'; return; }
          st.audio = await store.putMedia(clean, 'aud');
          recBtn.textContent = '🎙️ Volver a grabar'; playBtn.hidden = delAudio.hidden = false; status.textContent = 'Grabación guardada.';
        };
        rec.start(); recBtn.textContent = '⏹ Detener (máx. 20 s)'; status.textContent = 'Grabando…';
        recTimer = setTimeout(stopRec, 20000);
      } catch { status.textContent = 'No hay permiso para usar el micrófono.'; }
    };

    const form = h('form', {},
      h('h2', { id: 'ed-title', text: title }),
      h('div', { class: 'modal-body' },
        h('div', { class: 'row' }, preview, h('div', { class: 'stack', style: { flex: '1' } },
          field(labelText, label),
          withText ? field('Texto que se dirá', text) : null)),
        grammar,
        withSeconds ? field('Tiempo para este paso (minutos, 0 = sin temporizador)', seconds) : null,
        h('details', { open: !st.img },
          h('summary', { text: 'Imagen' }),
          h('div', { class: 'stack' },
            h('div', { class: 'row' }, q, h('button', { type: 'button', class: 'btn', text: '🔎 Buscar', onclick: doSearch })),
            results,
            h('div', { class: 'row' }, h('label', { class: 'btn', for: 'ed-photo', text: '📷 Foto o galería' }), photo,
              st.img ? h('button', { type: 'button', class: 'btn ghost', text: 'Quitar imagen', onclick: e => { st.img = ''; e.currentTarget.remove(); refreshPreview(); } }) : null),
            h('p', { class: 'muted', text: 'O elige un emoji:' }), emojiRow)),
        withAudio ? h('details', { open: !!st.audio }, h('summary', { text: 'Mensaje grabado (opcional)' }),
          h('p', { class: 'muted', text: 'Si grabas un mensaje, se reproducirá tu grabación en lugar de la voz sintética.' }),
          h('div', { class: 'row' }, recBtn, playBtn, delAudio)) : null,
        extra, status),
      h('div', { class: 'modal-actions' },
        h('button', { type: 'button', class: 'btn', text: 'Cancelar', onclick: () => done(null) }),
        h('button', { type: 'submit', class: 'btn primary', text: 'Guardar' })));
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doSearch(); } });
    form.onsubmit = e => {
      e.preventDefault();
      if (!label.value.trim()) { label.focus(); return; }
      done({ ...st, label: label.value.trim(), text: text.value.trim(), pos: posSel.value, level: Number.isFinite(Number(lvlSel.value)) ? Number(lvlSel.value) : 1, pinned: pin.checked, rate: Number(rateSel.value) || 0, seconds: Math.round(Math.max(0, Math.min(120, Number(seconds.value) || 0)) * 60) });
    };
    dlg.addEventListener('cancel', e => { e.preventDefault(); done(null); });
    dlg.append(form); document.body.append(dlg); dlg.showModal(); label.focus();
    function done(v) { stopRec(); dlg.close(); dlg.remove(); resolve(v); }
  });
}
void toast;
