// Asistente IA del profesorado: crea historias sociales y rutinas a partir de una frase, adapta textos a lectura
// fácil, redacta objetivos, mensajes a la familia y el resumen de la semana, y propone actividades. Todo lo calcula
// la propia tablet (ver core/ai.js). Lo generado se revisa y se edita antes de guardarlo.
import { withMic } from '../core/dictation.js';
import { h, toast, pageHeader, select, field, uid, confirmDialog } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth } from '../core/auth.js';
import * as ai from '../core/ai.js';
import { dropLeaks } from '../core/leaks.js';
import { textToPictos } from '../core/text2picto.js';
import { dictForProfile, setText } from './textpicto.js';
import { storyFor, routineFor } from '../data/stories.js';
import { addStory } from './stories.js';
import { normRoutine } from '../core/validate.js';
import { requestRole } from '../main.js';
import { weekSummary } from './linkwork.js';
import { share } from '../core/work.js';
import { shareText } from '../core/native.js';

const SYSTEM = 'Eres un maestro de educación especial y logopeda con experiencia en comunicación aumentativa (pictogramas ARASAAC), historias sociales y lectura fácil. Escribes siempre en castellano de España (nunca en catalán ni en inglés) y con buena ortografía, con frases cortas, concretas y positivas. Nunca inventas datos personales ni diagnósticos.';
let busy = false;

export function render(root) {
  const p = store.profile, d = store.data;
  root.append(pageHeader('Asistente IA', 'Ideas y borradores para trabajar con ' + p.name + ', calculados en esta tablet'));
  const status = h('section', { class: 'card stack', 'aria-label': 'Estado de la IA' });
  const tools = h('div', { class: 'stack' });
  root.append(status, tools);
  drawStatus();

  async function drawStatus() {
    status.replaceChildren(h('h2', { text: '🤖 IA en esta tablet' }));
    if (!(await ai.engineAvailable())) { status.append(h('p', { class: 'error', text: 'Esta copia de la app no trae el motor de IA. Instala la versión publicada en GitHub.' })); return; }
    status.append(h('p', { class: 'muted', text: '🔒 Funciona sin internet y nada sale de la tablet: ni lo que escribes ni los datos del alumno. Usa un modelo abierto (Qwen3, licencia Apache 2.0) que se descarga una sola vez.' }),
      h('p', { class: 'muted', text: '⚠️ La IA puede equivocarse. Revisa y corrige siempre el texto antes de usarlo con el alumno.' }));
    const mem = ai.deviceMemory();
    if (mem && mem < 4) status.append(h('p', { class: 'lock-banner', text: '⚠️ Esta tablet tiene unos ' + mem + ' GB de memoria y la IA necesita 4 GB. Puede que no funcione o que la app tenga que volver a abrirse. Cierra las demás apps antes de usarla.' }));
    if (ai.modelReady()) {
      const m = ai.modelInfo();
      const low = h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: ai.lowMemoryMode(), onchange: async e => { await ai.setLowMemory(e.target.checked); toast(e.target.checked ? 'Asistente IA: modo de poca memoria activado.' : 'Asistente IA: vuelve a usar la memoria normal.'); } }), h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: 'Modo de poca memoria (textos algo más cortos; úsalo si la app se cierra)' }));
      low.querySelector('input').checked = ai.lowMemoryMode();
      status.append(low);
      status.append(h('div', { class: 'row' }, h('span', { class: 'grow', text: '✅ Listo: ' + (ai.MODELS[m.key]?.label || 'modelo descargado') }),
        h('button', { type: 'button', class: 'btn small', text: '🔁 Cambiar de modelo', onclick: async () => {
          if (!(await confirmDialog('Cambiar de modelo', 'Se borra el modelo actual para dejar sitio y podrás descargar otro.', 'Cambiar'))) return;
          await ai.removeModel(); drawStatus(); drawTools(); } }),
        h('button', { type: 'button', class: 'btn small danger', text: '🗑️ Borrar el modelo', onclick: async () => {
          if (!(await confirmDialog('Borrar el modelo de IA', 'Se libera el espacio. Para volver a usar el asistente habrá que descargarlo otra vez.', 'Borrar', true))) return;
          await ai.removeModel(); toast('Modelo borrado.'); drawStatus(); drawTools(); } })));
      drawTools();
      return;
    }
    const which = select(Object.entries(ai.MODELS).map(([k, m]) => [k, m.label]), 'normal', { 'aria-label': 'Modelo de IA' });
    const note = h('p', { class: 'muted', text: ai.MODELS.normal.note });
    which.addEventListener('change', () => (note.textContent = ai.MODELS[which.value].note));
    const bar = h('progress', { max: 100, value: 0, hidden: true, 'aria-label': 'Descarga del modelo' });
    const btn = h('button', { type: 'button', class: 'btn primary', text: '⬇️ Descargar el modelo', onclick: async () => {
      if (!navigator.onLine) return toast('Hace falta internet (mejor con wifi) solo para esta descarga.', 'warn');
      btn.disabled = true; bar.hidden = false;
      try {
        await ai.download(which.value, f => { bar.value = Math.round(f * 100); btn.textContent = 'Descargando… ' + Math.round(f * 100) + ' %'; });
        toast('Modelo descargado. Ya funciona sin internet.'); drawStatus();
      } catch (e) { toast((e?.message || 'No se pudo descargar.') + ' Al volver a pulsar continúa donde se quedó.', 'error'); btn.disabled = false; btn.textContent = '⬇️ Reintentar la descarga'; }
    } });
    status.append(field('Modelo', which), note, h('p', { class: 'muted', text: 'Conviene hacerlo con wifi. Si se corta, al volver a pulsar sigue donde se quedó.' }), bar, h('div', { class: 'row' }, btn));
    tools.replaceChildren();
  }

  function drawTools() {
    tools.replaceChildren();
    if (!ai.modelReady()) return;
    const name = p.name;
    tool('📖', 'Historia social', 'Escribe la situación y se crea una historia en primera persona, con pictogramas.',
      'Ej.: ir al dentista, el simulacro de incendios, cuando cambia la profe', t =>
        ({ text: `Historia social para ${name}: ${t}`, temp: 0.4, max: 240,
        pre: 'Escribes historias sociales: 6 frases cortas, una por línea, en primera persona y en presente, concretas y realistas. Usa solo cosas que pasan de verdad en la situación pedida. Explican qué va a pasar, qué noto, qué puedo hacer si me pongo nervioso y cómo acaba. Sin números, sin título y sin inventar cosas extrañas.',
        shots: [['Historia social para Leo: ir a la piscina', 'Hoy voy a la piscina con papá.\nMe pongo el bañador en el vestuario.\nEl agua está un poco fría al principio.\nSi me asusto, me agarro al bordillo.\nNado un rato con mi churro.\nDespués me ducho y me visto.'],
          ['Historia social para Leo: vienen visitas a casa', 'Esta tarde vienen mis abuelos a casa.\nLlaman al timbre y les abro con mamá.\nPuede que me den un abrazo.\nSi necesito descansar, voy a mi cuarto.\nMerendamos todos juntos.\nLuego se van y les digo adiós.']],
        leaks: [{ unless: /pisci|nata|nad(ar|o)|playa|\bmar\b|rio|acuat|agua/, words: ['piscina', 'banador', 'bordillo', 'churro', 'nado', 'vestuario'] }, { unless: /visita|abuel|famili|invitad|navidad|cumple|casa/, words: ['abuelos', 'timbre', 'merendamos'] }] }),
      (text, topic) => [saveBtn('💾 Guardar como historia social', () => saveStory(topic, ai.lines(text())))], 2, 400, [], readyStory);
    tool('🪜', 'Rutina paso a paso', 'Divide una tarea en pasos cortos con pictogramas.', 'Ej.: lavarse los dientes, prepararse para el recreo', t =>
      ({ text: `Pasos para: ${t}`, temp: 0.3, max: 140,
        pre: 'Divides tareas cotidianas en pasos para niños: de 3 a 7 pasos, en orden, uno por línea, cada uno con un verbo en infinitivo y de 2 a 5 palabras. Solo los pasos de la tarea pedida.',
        shots: [['Pasos para: lavarse las manos', 'Abrir el grifo\nMojar las manos\nEchar jabón\nFrotar las manos\nAclarar con agua\nSecar las manos'],
          ['Pasos para: poner la mesa', 'Coger el mantel\nExtender el mantel\nPoner los platos\nColocar los cubiertos\nPoner los vasos']],
        leaks: [{ unless: /lav|man(o|os)\b|duch|ban|agua|dient|freg|limpi|higien/, words: ['grifo', 'jabon'] }, { unless: /mesa|com(er|ida|edor)|cen|cocin|plat|freg|desayun|merend/, words: ['mantel', 'platos', 'cubiertos'] }] }),
      (text, topic) => [saveBtn('💾 Guardar como rutina', () => saveRoutine(topic, ai.lines(text())))], 2, 400, [], readyRoutine);
    tool('🧩', 'Tablero nuevo', 'Escribe un tema y la IA propone el vocabulario; se crea una categoría nueva en el tablero con sus pictogramas.', 'Ej.: excursión al zoo, la piscina, el cumpleaños de Lucía', t =>
      ({ text: `Vocabulario para: ${t}`, temp: 0.3, max: 160,
        pre: 'Propones vocabulario para un tablero de comunicación con pictogramas: entre 10 y 16 palabras o expresiones muy cortas (1 a 3 palabras), una por línea, sin números. Mezcla personas, cosas, acciones (verbos en infinitivo) y alguna expresión útil como «quiero» o «no me gusta». Solo palabras del tema pedido, sin repetir ninguna.',
        avoid: ['carro', 'fruta', 'leche', 'pan', 'cajera', 'pagar', 'bolsa', 'coger', 'estantería', 'cola', 'dinero'],
        shots: [['Vocabulario para: ir al supermercado', 'carro\nfruta\nleche\npan\ncajera\npagar\nbolsa\ncoger\nestantería\ncola\ndinero\nquiero\nno me gusta\nayuda']] }),
      (text, topic) => [saveBtn('💾 Crear el tablero', e => saveBoard(topic, ai.lines(text()), e))]);
    tool('📝', 'Lectura fácil', 'Pega un texto (una circular, un cuento, un enunciado) y se adapta a frases sencillas.', 'Pega aquí el texto', t =>
      `Adapta este texto a lectura fácil para un alumno con dificultades de comprensión: frases de 12 palabras como mucho, una idea por frase, palabras sencillas y sin metáforas. Una frase por línea. Texto:\n"""${t}"""`,
      text => [h('button', { type: 'button', class: 'btn', text: '🧩 Verlo con pictogramas', onclick: () => { setText(ai.lines(text()).join(' ')); location.hash = '#/textpicto'; } }), copyBtn(text)], 6, 2000);
    tool('🎯', 'Objetivo de aprendizaje', 'Describe qué quieres trabajar y se redacta un objetivo observable con su criterio.', 'Ej.: que pida ayuda cuando no puede abrir algo', t =>
      ({ text: `Redacta un objetivo de aprendizaje observable y medible para ${name} sobre: ${t}.\nResponde con exactamente dos líneas:\nObjetivo: (una frase con verbo de acción)\nCriterio: (cómo saber que se ha conseguido, con números; por ejemplo 4 de 5 ocasiones en dos semanas)`, temp: 0.3, max: 160 }),
      text => auth.can('manage-goals') ? [saveBtn('💾 Crear el objetivo', () => saveGoal(text()))] : [copyBtn(text)]);
    tool('💡', 'Ideas de actividades', 'Propuestas para trabajar un objetivo en clase y en casa.', 'Ej.: pedir con «quiero» + objeto', t =>
      `Propón 4 actividades breves y concretas para trabajar con ${name} este objetivo: ${t}. Dos para clase y dos para casa, usando pictogramas cuando ayude. Una actividad por línea, empezando por «Clase:» o «Casa:».`,
      text => [copyBtn(text)], 2, 300, d.goals.filter(g => g.status === 'activo').map(g => g.title));
    tool('💬', 'Mensaje para la familia', 'Escribe unas notas rápidas y se redacta un mensaje claro y cercano.', 'Ej.: hoy ha pedido agua solo, mañana excursión, traer gorra', t =>
      `Redacta un mensaje breve (80 palabras como mucho), cercano y respetuoso, del profesorado a la familia de ${name}, a partir de estas notas: ${t}.\nSin saludo largo ni firma. No añadas nada que no esté en las notas.`,
      text => [d.link ? h('button', { type: 'button', class: 'btn primary', text: '📤 Enviar por Casa y cole', onclick: () => sendMsg(text()) }) : '', copyBtn(text)]);
    const week = () => weekSummary(d, 0).lines.map(([, x]) => x).join('\n');
    tool('📊', 'Resumen de la semana para la familia', 'Con los datos de la semana (tareas, partes, objetivos, observaciones) redacta un párrafo para casa.', '', () =>
      `Con estos datos de la semana de ${name}, escribe un párrafo de 80 a 120 palabras para la familia: positivo, claro, sin tecnicismos, con un logro concreto y una propuesta para practicar en casa. Usa solo estos datos:\n${week()}`,
      text => [h('button', { type: 'button', class: 'btn', text: '📤 Compartir', onclick: () => shareOrCopy(text()) }), d.link ? h('button', { type: 'button', class: 'btn', text: '💬 Enviar por Casa y cole', onclick: () => sendMsg(text()) }) : ''], 0);
  }

  // Una herramienta: entrada, botón de generar, resultado editable y acciones.
  function tool(icon, title, desc, placeholder, prompt, actions, rows = 2, max = 400, suggestions = [], ready = null) {
    const input = rows ? h('textarea', { rows, maxlength: max, 'aria-label': title + ': qué necesitas', placeholder }) : null;
    const out = h('textarea', { rows: 7, class: 'ai-out', 'aria-label': title + ': resultado (puedes editarlo)', hidden: true });
    const acts = h('div', { class: 'row', hidden: true });
    const info = h('p', { class: 'muted', 'aria-live': 'polite' });
    let ctrl = null;
    const gen = h('button', { type: 'button', class: 'btn primary', text: '✨ Generar', onclick: async () => {
      if (ctrl) { ctrl.abort(); return; }
      if (busy) return toast('Espera a que termine la otra petición.', 'warn');
      const t = input ? input.value.trim() : '';
      if (input && !t) { input.focus(); return toast('Escribe primero qué necesitas.', 'warn'); }
      busy = true; ctrl = new AbortController(); gen.textContent = '⏹️ Parar'; out.hidden = false; acts.hidden = true; out.value = '';
      info.textContent = 'Cargando la IA en la memoria de la tablet… (la primera vez tarda un poco)';
      try {
        await ai.ensureLoaded(f => (info.textContent = 'Cargando la IA… ' + Math.round(f * 100) + ' %'));
        info.textContent = 'Escribiendo…';
        const t0 = Date.now();
        const pr = prompt(t), q = typeof pr === 'string' ? { text: pr } : pr;
        const msgs = [{ role: 'system', content: SYSTEM + (q.pre ? '\n' + q.pre : '') }, ...(q.shots || []).flatMap(([u, a]) => [{ role: 'user', content: u }, { role: 'assistant', content: a }]), { role: 'user', content: q.text }];
        const res = await ai.chat(msgs, { signal: ctrl.signal, temperature: q.temp ?? 0.6, maxTokens: q.max ?? 600, onText: x => { out.value = x; } });
        let final = res;
        // Palabras del ejemplo que el modelo copia sin venir a cuento: se quitan (salvo si el tema las menciona).
        if (q.avoid) { const topic = t.toLowerCase(); final = ai.lines(res).filter(l => !q.avoid.includes(l.toLowerCase().trim()) || topic.includes(l.toLowerCase().trim())).filter((l, i, a) => a.indexOf(l) === i).join('\n'); }
        if (q.leaks) { const ls = ai.lines(res), kept = dropLeaks(ls, t, q.leaks); if (kept.length < ls.length) final = kept.join('\n'); }
        out.value = final; info.textContent = 'Listo en ' + Math.max(1, Math.round((Date.now() - t0) / 1000)) + ' s. Revísalo y corrígelo si hace falta.';
        acts.replaceChildren(...actions(() => out.value, t).filter(Boolean)); acts.hidden = false;
      } catch (e) {
        if (e?.name === 'AbortError') { info.textContent = 'Parado.'; acts.replaceChildren(...actions(() => out.value, t).filter(Boolean)); acts.hidden = !out.value; }
        else { info.textContent = ''; toast(e?.message || 'La IA no ha podido responder.', 'error'); }
      } finally { busy = false; ctrl = null; gen.textContent = '✨ Generar'; }
    } });
    // Si ya hay una escrita por personas para ese tema, se ofrece antes de inventar otra.
    const have = h('div', { class: 'ready', 'aria-live': 'polite', hidden: true });
    if (ready) input.addEventListener('input', () => {
      const r = ready(input.value); if (have.dataset.id === (r?.id || '')) return;
      have.dataset.id = r?.id || ''; have.hidden = !r; have.replaceChildren(...(r ? [h('p', { text: '📚 Ya hay una escrita: ' + r.emoji + ' «' + r.name + '». Es más fiable que la IA y se puede cambiar.' }), h('button', { type: 'button', class: 'btn', text: '📚 Usar la que ya está escrita', onclick: r.use })] : []));
    });
    const sug = suggestions.length && input ? h('div', { class: 'row', role: 'group', 'aria-label': 'Objetivos activos' }, suggestions.slice(0, 6).map(s => h('button', { type: 'button', class: 'btn small', text: s, onclick: () => { input.value = s; } }))) : '';
    tools.append(h('section', { class: 'card stack ai-tool', 'aria-label': title }, h('h2', { text: icon + ' ' + title }), h('p', { class: 'muted', text: desc }), input ? withMic(input) : '', have, sug, h('div', { class: 'row' }, gen), info, out, acts));
  }

  const saveBtn = (label, fn) => h('button', { type: 'button', class: 'btn primary', text: label, onclick: fn });
  // Tablero: cada palabra con el pictograma del tablero o de los incluidos; si no hay y hay internet, de ARASAAC.
  async function saveBoard(topic, words, e) {
    words = [...new Set(words.map(w => w.replace(/[.;:]+$/, '').trim()).filter(w => w && w.length <= 40))].slice(0, 24);
    if (!words.length) return toast('No hay palabras que guardar.', 'warn');
    const btn = e?.currentTarget; if (btn) btn.disabled = true;
    const { downloadByKeyword } = await import('../core/arasaac.js');
    const items = []; let net = 0;
    for (const w of words) {
      const pic = pictoFor(w);
      if (!pic.emoji && !pic.kw && !pic.img && navigator.onLine !== false) { try { const img = await downloadByKeyword(w); if (img) { pic.img = img; net++; } } catch { /* sin conexión */ } }
      items.push({ id: uid(), label: w.slice(0, 40), text: w, ...pic });
      if (btn) btn.textContent = 'Creando… ' + items.length + '/' + words.length;
    }
    const cat = { id: uid(), name: titleOf(topic).slice(0, 40), emoji: '🧩', img: '', hidden: false, core: false, items };
    d.board.push(cat); store.save();
    toast('Tablero «' + cat.name + '» creado con ' + items.length + ' palabras (' + items.filter(i => i.emoji || i.kw || i.img).length + ' con pictograma' + (net ? ', ' + net + ' de ARASAAC' : '') + ').');
    location.hash = '#/communicate';
  }
  const copyBtn = text => h('button', { type: 'button', class: 'btn', text: '📋 Copiar', onclick: async () => { try { await navigator.clipboard.writeText(text()); toast('Copiado.'); } catch { toast('No se pudo copiar.', 'error'); } } });
  async function shareOrCopy(t) { try { if (!(await shareText(t))) { await navigator.clipboard.writeText(t); toast('Copiado.'); } } catch (e) { if (e?.name !== 'AbortError') toast('No se pudo compartir.', 'error'); } }
  // Pictograma de cada frase: el de la primera palabra con significado que tenga pictograma.
  const dict = dictForProfile();
  const pictoFor = line => { const e = textToPictos(line, dict).find(t => t.entry && !t.glue)?.entry; return e ? { emoji: e.emoji || '', kw: e.kw || '', img: e.img || '' } : { emoji: '', kw: '', img: '' }; };
  const titleOf = t => { const s = String(t || '').trim().replace(/[.]+$/, ''); return (s.charAt(0).toUpperCase() + s.slice(1)).slice(0, 80) || 'Nueva'; };
  function saveStory(topic, ls) {
    if (!ls.length) return toast('No hay frases que guardar.', 'warn');
    const s = { id: uid(), title: titleOf(topic), emoji: '📖', steps: ls.slice(0, 20).map(text => ({ text, ...pictoFor(text), audio: '' })) };
    d.stories.push(s); store.save(); toast('Historia guardada en Historias sociales.'); location.hash = '#/stories/read/' + s.id;
  }
  function saveRoutine(topic, ls) {
    if (!ls.length) return toast('No hay pasos que guardar.', 'warn');
    const r = { id: uid(), name: titleOf(topic), emoji: '🪜', steps: ls.slice(0, 20).map(text => ({ id: uid(), text, ...pictoFor(text), video: '', seconds: 0 })) };
    d.routines.push(r); store.save(); toast('Rutina guardada.'); location.hash = '#/routines/play/' + r.id;
  }
  function readyStory(t) {
    const s = storyFor(t); if (!s) return null;
    return { id: s.id, emoji: s.emoji, name: s.title, use: async () => { if (!(await requestRole('edit-content'))) return; const n = addStory(d, s); if (n) { toast('Historia lista en Historias sociales.'); location.hash = '#/stories/read/' + n.id; } } };
  }
  function readyRoutine(t) {
    const r = routineFor(t); if (!r) return null;
    return { id: r.id, emoji: r.emoji, name: r.name, use: async () => {
      if (!(await requestRole('edit-content'))) return;
      let n = d.routines.find(x => x.id === r.id || x.shared === r.id);
      if (!n) { if (d.routines.length >= 60) return toast('Máximo de 60 rutinas.', 'warn'); n = normRoutine(r); d.routines.push(n); store.save(); }
      toast('Rutina lista en Rutinas.'); location.hash = '#/routines/play/' + n.id; } };
  }
  function saveGoal(text) {
    const obj = (text.match(/objetivo\s*:\s*(.+)/i) || [])[1]?.trim(), crit = (text.match(/criterio\s*:\s*(.+)/i) || [])[1]?.trim();
    if (!obj) return toast('No encuentro la línea «Objetivo:». Corrígela y vuelve a pulsar.', 'warn');
    if (d.goals.length >= 100) return toast('Máximo de 100 objetivos.', 'warn');
    const now = new Date().toISOString();
    const g = { id: uid(), title: obj.slice(0, 200), area: 'Comunicación', notes: '', criteria: (crit || '').slice(0, 500), status: 'activo', createdAt: now, updatedAt: now, createdBy: auth.role, group: '', logs: [] };
    d.goals.push(g); store.save(); const { logs, ...def } = g; share('goal', { goal: def }); toast('Objetivo creado en Seguimiento.'); location.hash = '#/panel';
  }
  async function sendMsg(text) {
    if (!text.trim()) return;
    try {
      const { emit, deviceName } = await import('../core/sync.js');
      const ev = await emit(store.meta.active, 'msg', { text: text.trim().slice(0, 1000), role: auth.role });
      if (ev) { store.data.link.msgs.push({ id: ev.id, at: ev.at, from: deviceName(), role: auth.role, text: text.trim().slice(0, 1000), mine: true }); store.save(); toast('Mensaje enviado a la familia.'); }
    } catch (e) { toast(e?.message || 'No se pudo enviar.', 'error'); }
  }
  // Al salir del asistente se libera la memoria del modelo (el resto de la app va más desahogado).
  return () => { if (!busy) ai.unload(); };
}
