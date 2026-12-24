import { h, pageHeader, toast, confirmDialog, modal, field, select, toggle, fmtDate, todayKey } from '../core/ui.js';
import { calQuality } from '../core/facemath.js';
import { store, APP_VERSION } from '../core/store.js';
import { auth, ROLES } from '../core/auth.js';
import { startSpace, setStartSpace } from '../core/spaces.js';
import { speech } from '../core/speech.js';
import { saveFile, isNative, notifications, plugin, hasPlugin, shareText } from '../core/native.js';
import { bundledCount } from '../core/arasaac.js';
import { LANGS, translateCore } from '../data/languages.js';
import { espeakAvailable } from '../core/espeak.js';
import { piperSpeakers, piperAvailable, piperWhere, piperDownloadable, piperDownload, piperRemove, VOICE_MB } from '../core/piper.js';
import { encryptText, decryptText, isEncrypted, checkPassword } from '../core/crypto.js';
import { checkUpdate, installUpdate, buildInfo } from '../core/updates.js';
import { startTour } from '../core/guide.js';
import { vault } from '../core/vault.js';
import { MODULES } from '../core/validate.js';
import { POS, SUPPORT_PRESETS } from '../data/defaults.js';
import { applySettings } from '../main.js';

let tab = 'accesibilidad';
const calText = err => ({ buena: '✅ Precisión buena.', justa: '🟡 Precisión justa: usa pocos botones y grandes.', mala: '🔴 Precisión mala: mejor mover la cabeza, o repetir con más luz y la tablet fija.' })[calQuality(err)];
export function render(root, [initialTab]) {
  if (initialTab) tab = initialTab;
  const tabs = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Secciones de ajustes' });
  const body = h('div', { style: { marginTop: '14px' } });
  root.append(pageHeader('Ajustes', 'Perfil: ' + store.profile.name + ' · los ajustes de accesibilidad y voz son de cada perfil'), tabs, body);
  const s = store.settings;
  const set = (k, v) => { s[k] = v; store.save(); applySettings(); };
  function draw() {
    const list = [['accesibilidad', '♿ Accesibilidad'], ['voz', '🔊 Voz y tablero'], ['secciones', '🧩 Secciones y bloqueo'], ['ficha', '🪪 Ficha de ayuda'], ['roles', '🔐 Roles y PIN'], ['copias', '💾 Copias y descargas'], ['acerca', 'ℹ️ Acerca de']];
    tabs.replaceChildren(...list.map(([v, l]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === v), text: l, onclick: () => { tab = v; draw(); } })));
    body.replaceChildren();
    ({ accesibilidad, voz, secciones, ficha, roles, copias, acerca })[tab]();
  }
  // Tablero según el apoyo que necesita: aplica a la vez varios ajustes (orientativo; cada ajuste se puede cambiar después).
  function supportCard() {
    const matches = p => Object.entries(p.settings).every(([k, v]) => s[k] === v);
    return h('section', { class: 'card stack', 'aria-label': 'Tablero según el apoyo' }, h('h2', { text: '🤝 Tablero según el apoyo' }),
      h('p', { class: 'muted', text: 'Elige cuánto apoyo necesita ahora para comunicarse: se ajustan juntos el tamaño, los pictogramas por fila, el nivel de lenguaje y las opciones de Comunicar. Es orientativo (no es un diagnóstico) y cada ajuste se puede cambiar después; lo ideal es ir dando más vocabulario a medida que lo usa.' }),
      h('div', { class: 'support-presets' }, SUPPORT_PRESETS.map(p => h('button', { type: 'button', class: 'support-preset', 'aria-pressed': String(matches(p)), onclick: () => {
        for (const [k, v] of Object.entries(p.settings)) s[k] = v;
        store.save(); applySettings(); toast('Aplicado: ' + p.label.toLowerCase() + '.'); draw();
      } }, h('strong', { text: p.label }), h('span', { text: p.desc })))),
      h('p', { class: 'muted', text: 'Basado en las intensidades de apoyo (generalizado, extenso, limitado, intermitente) del modelo de apoyos de la AAIDD.' }));
  }
  function accesibilidad() {
    const size = h('input', { type: 'range', min: 0.85, max: 1.6, step: 0.05, value: s.textScale, 'aria-label': 'Tamaño del texto', oninput: e => { set('textScale', Number(e.target.value)); out.textContent = Math.round(s.textScale * 100) + '%'; } });
    const out = h('output', { text: Math.round(s.textScale * 100) + '%' });
    body.append(supportCard(), h('div', { class: 'card stack' }, h('h2', { text: 'Visión' }),
      h('div', { class: 'field' }, h('span', { class: 'field-label', text: 'Tamaño del texto ' }), h('div', { class: 'row' }, size, out)),
      toggle('Alto contraste', s.contrast, v => set('contrast', v)),
      field('Tema', select([['auto', 'Automático (según el sistema)'], ['light', 'Claro'], ['dark', 'Oscuro']], s.theme, { onchange: e => set('theme', e.target.value) })),
      toggle('Mostrar el nombre bajo cada pictograma', s.showLabels, v => set('showLabels', v)),
      toggle('Nombres en MAYÚSCULAS', s.upper, v => set('upper', v))),
      h('div', { class: 'card stack' }, h('h2', { text: 'Movimiento y toque' }),
        toggle('Reducir animaciones y estímulos', s.reduceMotion, v => set('reduceMotion', v)),
        field('Pulsación mantenida para activar', select([['0', 'Desactivada (toque normal)'], ['300', '0,3 segundos'], ['600', '0,6 segundos'], ['1000', '1 segundo'], ['1500', '1,5 segundos']], s.holdMs,
          { onchange: e => set('holdMs', Number(e.target.value)) }), 'Evita activaciones accidentales por temblor o movimientos involuntarios. El teclado y TalkBack funcionan siempre de forma directa.')),
      h('div', { class: 'card stack' }, h('h2', { text: 'Acceso por pulsador (barrido)' }),
        toggle('Barrido automático', s.scan, v => set('scan', v)),
        field('Velocidad del barrido', select([['800', 'Rápido (0,8 s)'], ['1500', 'Normal (1,5 s)'], ['2500', 'Lento (2,5 s)'], ['4000', 'Muy lento (4 s)']], s.scanMs, { onchange: e => set('scanMs', Number(e.target.value)) }),
          'Los botones se resaltan uno a uno. Pulsa Espacio, Intro, la barra inferior o un pulsador adaptado para elegir.')),
      faceCard(),
      h('div', { class: 'card stack' }, h('h2', { text: 'Audición' }),
        toggle('Subtítulos: mostrar en grande lo que dice la voz', s.captions, v => set('captions', v)),
        h('p', { class: 'muted', text: 'Útil si la persona usuaria o su interlocutor no oyen bien, o en sitios con ruido. Los avisos del temporizador y los recordatorios también vibran.' })),
      h('p', { class: 'muted', text: 'Compatible con lectores de pantalla (TalkBack): todos los botones tienen nombre accesible y las pantallas anuncian su título.' }));
  }
  // Control con la cara y los ojos (cámara delantera). Se usa en las pantallas del alumno, no en las de adultos.
  function faceCard() {
    const box = h('section', { class: 'card stack', 'aria-label': 'Control con la cara y los ojos' }), F = () => import('../core/facecontrol.js');
    const put = (k, v) => { set('face', { ...s.face, [k]: v }); paint(); };
    const run = fn => async e => { const b = e.currentTarget; b.disabled = true; try { await fn(await F()); } catch (er) { toast(er.message, 'error'); } b.disabled = false; };
    const secs = l => l.map(v => [String(v), (v / 1000).toLocaleString('es') + (v === 1000 ? ' segundo' : ' segundos')]);
    function paint() {
      const f = s.face, cal = store.meta.faceCal?.[store.meta.active], pointer = f.mode !== 'switch';
      const gestures = [['blink', '😌 Cerrar los ojos un momento'], ['mouth', '😮 Abrir la boca'], ['smile', '😄 Sonreír'], ['brows', '🤨 Subir las cejas']];
      box.replaceChildren(h('h2', { text: '🙂 Control con la cara y los ojos' }),
        h('p', { class: 'muted', text: 'Para quien no puede tocar la pantalla. Usa la cámara delantera: la imagen se analiza en la tablet, no se guarda ni se envía. Funciona sin internet.' }),
        toggle('Usar la cara para manejar PICTOMARU', f.on, async v => {
          if (v) try { await (await F()).check(); } catch (e) { toast(e.message, 'error'); return paint(); }
          put('on', v); if (v) toast('Activado. Empieza a funcionar al volver a las pantallas del alumno.');
        }),
        f.on ? h('div', { class: 'stack' },
          field('Cómo se maneja', select([['head', '🙂 Mover la cabeza (recomendado)'], ['eyes', '👀 Mover los ojos (experimental)'], ['switch', '😌 Un gesto como pulsador, con el barrido']], f.mode, { onchange: e => put('mode', e.target.value) }),
            f.mode === 'head' ? 'Un puntero sigue la cabeza. Basta con movimientos pequeños.' : f.mode === 'eyes' ? 'Un puntero sigue la mirada. Con la cámara de una tablet es poco preciso: va mejor con pocos botones y grandes, la tablet fija y buena luz. No sustituye a un lector ocular.' : 'Los botones se resaltan uno a uno y el gesto elige. Es lo que menos movimiento pide.'),
          f.mode === 'eyes' ? h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn' + (cal ? '' : ' primary'), text: cal ? '🎯 Calibrar otra vez' : '🎯 Calibrar la mirada', onclick: run(async m => {
            const r = await m.calibrateGaze(); if (r) toast(calText(r.err)); paint(); }) }), h('span', { class: cal ? 'muted' : 'error', text: cal ? calText(cal.err) : 'Falta calibrar: mientras tanto se usa la cabeza.' })) : '',
          field('Cómo elige', select(pointer ? [['dwell', '⏱️ Quedarse quieto encima'], ...gestures] : gestures, pointer ? f.select : f.select === 'dwell' ? 'blink' : f.select, { onchange: e => put('select', e.target.value) })),
          pointer && f.select === 'dwell' ? field('Tiempo quieto para elegir', select(secs([800, 1000, 1500, 2000, 3000, 4000]), f.dwell, { onchange: e => put('dwell', Number(e.target.value)) }), 'Si elige sin querer, sube el tiempo.')
            : field('Tiempo que hay que mantener el gesto', select(secs([400, 600, 1000, 1500, 2000]), f.hold, { onchange: e => put('hold', Number(e.target.value)) }), 'Un parpadeo normal dura unas décimas y no cuenta.'),
          f.mode === 'head' ? field('Sensibilidad', select([['1', 'Muy baja (movimientos amplios)'], ['2', 'Baja'], ['3', 'Normal'], ['4', 'Alta'], ['5', 'Muy alta (movimientos muy pequeños)']], f.sens, { onchange: e => put('sens', Number(e.target.value)) })) : '',
          pointer ? h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', text: '🧪 Probar', onclick: run(m => m.trial(s.face, () => {
            let n = 0; const out = h('p', { role: 'status', 'data-noface': '', text: 'Mira al centro un segundo y ve a cada dibujo.' });
            return modal('Probar el control con la cara', h('div', { class: 'stack' }, out, h('div', { class: 'face-trial' }, ['🍎', '🐶', '🚗', '⚽', '🌞', '🎵'].map(x => h('button', { type: 'button', class: 'btn', 'aria-label': 'Dibujo ' + x, text: x, onclick: () => { out.textContent = x + ' Elegido. Llevas ' + ++n + '.'; } })))), [{ label: 'Cerrar', value: null }]);
          })) })) : '',
          h('p', { class: 'muted', text: 'Consejos: tablet fija a la altura de la cara, a unos 40-60 cm, y la luz delante, no detrás. Abajo se ve siempre un cartel con la cámara activa, para pausar o volver a centrar. Gasta más batería. Es una ayuda de acceso que conviene ajustar con un terapeuta ocupacional o logopeda.' })) : '');
    }
    paint(); return box;
  }
  function voz() {
    const rate = h('input', { type: 'range', min: 0.5, max: 1.6, step: 0.05, value: s.rate, 'aria-label': 'Velocidad de la voz', onchange: e => set('rate', Number(e.target.value)) });
    const pitch = h('input', { type: 'range', min: 0.5, max: 1.6, step: 0.05, value: s.pitch, 'aria-label': 'Tono de la voz', onchange: e => set('pitch', Number(e.target.value)) });
    const voiceSel = h('select', { onchange: e => set('voice', e.target.value) }, h('option', { value: '', text: (s.lang || 'es') === 'es' ? 'Automática: castellano de España' : 'Automática: la mejor voz en ' + LANGS[s.lang || 'es'].name }));
    const langSel = select(Object.entries(LANGS).map(([k, v]) => [k, v.name]), s.lang || 'es', { 'aria-label': 'Idioma de comunicación', onchange: async e => {
      const lang = e.target.value; s.voice = ''; set('lang', lang);
      if (await confirmDialog('Idioma: ' + LANGS[lang].name, 'La voz y la búsqueda de pictogramas pasan a ' + LANGS[lang].name + '. ¿Traducir también las palabras del vocabulario núcleo que no hayas cambiado? Tus pictogramas propios no se tocan.', 'Traducir núcleo')) {
        const n = translateCore(store.data.board, lang); store.save(); toast(n + ' palabras del núcleo en ' + LANGS[lang].name + '.');
      }
      draw();
    } });
    // Voz de Google (la más natural): instalarla, descargar el castellano y usarla, paso a paso.
    const googleCard = () => {
      const st = h('p', { role: 'status', class: 'muted', text: 'Comprobando…' });
      const useBtn = h('button', { type: 'button', class: 'btn primary', text: '✅ Usar la voz de Google', hidden: true });
      const refresh = async () => {
        const g = await speech.googleStatus();
        st.textContent = !g.installed ? 'No está instalada. Sigue los pasos 1 y 2.' : !g.castellano ? 'Instalada, pero falta la voz en castellano. Haz el paso 2.' : (String(s.voice) === String(g.index) ? 'En uso: ' : 'Lista para usar: ') + g.name + '.';
        st.className = g.castellano ? 'muted' : 'error';
        useBtn.hidden = !g.castellano || String(s.voice) === String(g.index);
        useBtn.onclick = () => { set('voice', String(g.index)); speech.speak('Hola, ahora hablo con la voz de Google.', { ...s, voice: String(g.index) }); toast('Voz de Google activada.'); refresh(); };
      };
      refresh();
      return h('div', { class: 'card stack', style: { marginTop: '12px' } }, h('h3', { style: { margin: 0 }, text: '🎙️ Voz de Google (la más natural)' }),
        h('p', { class: 'muted', text: 'Gratis. Después de instalarla funciona sin internet.' }), st,
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn', text: '1️⃣ Instalar «Servicios de voz de Google»', onclick: async () => { if (!(await speech.openGoogleTts())) toast('No se pudo abrir Play Store. Búscala allí como «Servicios de voz de Google».', 'warn'); } }),
          h('button', { type: 'button', class: 'btn', text: '2️⃣ Descargar la voz en castellano', onclick: async () => { if (!(await speech.openInstall())) speech.openTtsSettings(); } }),
          h('button', { type: 'button', class: 'btn', text: '⚙️ Ajustes de voz de Android', onclick: () => speech.openTtsSettings() })),
        h('div', { class: 'row' }, useBtn, h('button', { type: 'button', class: 'btn small', text: '🔄 Comprobar de nuevo', onclick: refresh })),
        h('p', { class: 'muted', text: 'En el paso 2 elige «Español (España)». En «Ajustes de voz de Android» pon «Servicios de voz de Google» como motor preferido.' }));
    };
    // Voz natural con IA: ya no va dentro de la APK (63 MB); se descarga aquí una vez y funciona sin internet.
    function naturalVoiceRow() {
      const box = h('div', { class: 'stack nat-voice', 'aria-live': 'polite' });
      const paint = async () => {
        const w = await piperWhere();
        if (w === 'incluida') return box.replaceChildren();
        if (w === 'descargada') return box.replaceChildren(h('p', { class: 'muted', text: '✅ Voz natural con IA descargada en esta tablet: funciona sin internet. Elígela arriba, en «Voz».' }),
          h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small', text: '🗑️ Quitar la voz natural (libera ' + VOICE_MB + ' MB)', onclick: async () => {
            if (!(await confirmDialog('Quitar la voz natural', 'Se borra de esta tablet. Podrás volver a descargarla cuando quieras.', 'Quitar', true))) return;
            if (String(s.voice || '').startsWith('piper')) set('voice', '');
            await piperRemove(); toast('Voz natural quitada.'); voiceSel.querySelectorAll('option[value^=piper]').forEach(o => o.remove()); paint(); } })));
        if (!(await piperDownloadable())) return box.replaceChildren(h('p', { class: 'muted', text: 'La voz natural con IA no está en la versión ligera. Usa la voz de la tablet o la voz incluida eSpeak.' }));
        const btn = h('button', { type: 'button', class: 'btn primary', text: '⬇️ Descargar la voz natural con IA (' + VOICE_MB + ' MB)' });
        btn.onclick = async () => {
          btn.disabled = true;
          try {
            await piperDownload(p => { btn.textContent = 'Descargando la voz… ' + p + ' %'; });
            for (const sp of await piperSpeakers()) voiceSel.append(h('option', { value: 'piper' + (sp.key ? ':' + sp.key : ''), text: 'Voz natural con IA, castellano (sin internet)' + (sp.key ? ' · ' + ({ F: 'mujer', M: 'hombre' }[sp.key] || sp.key) : '') }));
            const first = voiceSel.querySelector('option[value^=piper]'); if (first) { voiceSel.value = first.value; set('voice', first.value); }
            toast('Voz natural descargada. Ya funciona sin internet.'); paint();
          } catch (e) { toast(e.message || 'No se pudo descargar la voz.', 'error'); btn.disabled = false; btn.textContent = '⬇️ Volver a intentarlo'; }
        };
        box.replaceChildren(h('p', { class: 'muted', text: '🗣️ Voz natural con IA en castellano: suena mucho mejor que la robótica y funciona sin internet. Se descarga una sola vez (' + VOICE_MB + ' MB, mejor con wifi).' }), h('div', { class: 'row' }, btn));
      };
      paint();
      return box;
    }
    const voiceDiag = h('p', { class: 'muted', role: 'status', text: 'Comprobando la voz…' });
    speech.diagnose(s).then(r => { voiceDiag.textContent = r.included ? r.engine : r.engine + ' · ' + (r.using ? 'usará ' + r.using + (r.voice && !s.voice ? ' · voz predeterminada: ' + r.voice : '') : 'no hay voz en ' + LANGS[s.lang || 'es'].name) + (r.langs.length ? ' · idiomas instalados: ' + r.langs.length : ' · no se encontraron idiomas'); voiceDiag.className = r.using ? 'muted' : 'error'; });
    speech.voices(s.lang || 'es').then(async vs => { for (const v of vs) voiceSel.append(h('option', { value: v.id, text: v.name + ' (' + v.lang + ')' })); if (await piperAvailable()) for (const sp of await piperSpeakers()) voiceSel.append(h('option', { value: 'piper' + (sp.key ? ':' + sp.key : ''), text: 'Voz natural con IA, castellano (sin internet)' + (sp.key ? ' · ' + ({ F: 'mujer', M: 'hombre' }[sp.key] || sp.key) : '') })); if (await espeakAvailable()) voiceSel.append(h('option', { value: 'espeak', text: 'Voz robótica incluida (eSpeak)' })); voiceSel.value = s.voice; });
    const cols = select([2, 3, 4, 5, 6, 7, 8].map(n => [n, n + ' columnas' + (n <= 3 ? ' (botones grandes)' : '')]), s.columns, { onchange: e => set('columns', Number(e.target.value)) });
    body.append(h('div', { class: 'card stack' }, h('h2', { text: 'Voz' }),
      h('p', { class: 'muted', text: 'Motor de voz: ' + ({ native: 'voz del sistema Android', web: 'voz del navegador', none: 'no disponible' })[speech.engine] }),
      field('Idioma de comunicación', langSel, 'Voz, búsqueda de pictogramas y vocabulario núcleo. La conjugación automática solo funciona en español. Los menús y los mensajes de los juegos siguen en español.'),
      field('Velocidad', rate), field('Tono', pitch), field('Voz', voiceSel), naturalVoiceRow(),
      toggle('Decir cada pictograma al tocarlo', s.speakOnTap, v => set('speakOnTap', v)),
      toggle('Borrar la frase después de decirla', s.clearAfterSpeak, v => set('clearAfterSpeak', v)),
      toggle('Mostrar el teclado para escribir en Comunicar', s.keyboard, v => set('keyboard', v)),
      h('button', { type: 'button', class: 'btn', text: '🔊 Probar voz', onclick: () => speech.speak(({ es: 'Hola, soy la voz de PICTOMARU', ca: 'Hola, sóc la veu de PICTOMARU', gl: 'Ola, son a voz de PICTOMARU', eu: 'Kaixo, PICTOMARUren ahotsa naiz', en: 'Hello, I am the voice of PICTOMARU', fr: 'Bonjour, je suis la voix de PICTOMARU', pt: 'Olá, sou a voz do PICTOMARU', ro: 'Bună, sunt vocea lui PICTOMARU', ar: 'مرحبًا، أنا صوت بيكتومارو', uk: 'Привіт, я голос PICTOMARU' })[s.lang || 'es'], s) }),
      voiceDiag,
      speech.engine === 'native' ? googleCard() : null,
      speech.engine === 'native' ? h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', text: '⬇️ Instalar voces', onclick: async () => { if (!(await speech.openInstall())) toast('Abre Ajustes de Android → Accesibilidad → Salida de texto a voz.', 'warn'); } })) : null,
      speech.engine === 'native' ? h('p', { class: 'muted', text: 'Si no se oye nada: sube el volumen multimedia (no el del timbre), pulsa «Instalar voces» y descarga la voz en ' + LANGS[s.lang || 'es'].name + ', o elige «Servicios de voz de Google» en Ajustes de Android → Accesibilidad → Salida de texto a voz.' }) : null),
      h('div', { class: 'card stack' }, h('h2', { text: 'Tablero' }), field('Tamaño de la cuadrícula', cols),
        field('Pantalla al abrir la app', select([['home', 'Inicio'], ['communicate', 'Comunicar directamente']], s.home, { onchange: e => set('home', e.target.value) })),
        toggle('Modo sencillo (menos opciones en Comunicar)', s.simple, v => set('simple', v))),
      h('div', { class: 'card stack' }, h('h2', { text: 'Lenguaje y vocabulario núcleo' }),
        h('p', { class: 'muted', text: 'Buenas prácticas de CAA: palabras núcleo siempre en el mismo sitio, colores por tipo de palabra y vocabulario que crece sin cambiar de posición.' }),
        field('Nivel de lenguaje', select([[0, 'Nivel 0 · 5 palabras para empezar (yo, querer, más, no, sí)'], [1, 'Nivel 1 · primeras palabras'], [2, 'Nivel 2'], [3, 'Nivel 3'], [4, 'Nivel 4'], [5, 'Nivel 5 · todo el vocabulario']], s.langLevel, { onchange: e => set('langLevel', Number(e.target.value)) }),
          'Muestra solo las palabras hasta ese nivel. Al subir de nivel aparecen nuevas palabras en huecos que ya estaban reservados.'),
        toggle('Conservar los huecos de las palabras ocultas (recomendado)', s.keepSlots, v => set('keepSlots', v)),
        toggle('Barra núcleo fija en todas las categorías', s.coreBar, v => set('coreBar', v)),
        toggle('Colores por tipo de palabra (Fitzgerald)', s.fitzgerald, v => set('fitzgerald', v)),
        h('div', { class: 'fz-legend', 'aria-label': 'Leyenda de colores' }, Object.values(POS).map(p => h('span', {}, h('i', { style: { background: p.color } }), p.label))),
        toggle('Conjugar verbos tras «yo», «tú»… (yo + querer → yo quiero)', s.conjugate, v => set('conjugate', v)),
        toggle('🤟 Mostrar signos: al tocar un pictograma con signo grabado, se ve el vídeo o la foto del signo', s.showSigns, v => set('showSigns', v))),
      timeBoards());
  }
  // Tablero según la hora: al abrir Comunicar en esa franja se muestra esa categoría.
  function timeBoards() {
    const d = store.data, box = h('div', { class: 'stack' });
    const cats = d.board.filter(c => !c.hidden);
    const drawTB = () => {
      box.replaceChildren(...d.timeBoards.map((r, i) => {
        const from = h('input', { type: 'time', value: r.from, 'aria-label': 'Desde (franja ' + (i + 1) + ')', onchange: e => { r.from = e.target.value || r.from; store.save(); } });
        const to = h('input', { type: 'time', value: r.to, 'aria-label': 'Hasta (franja ' + (i + 1) + ')', onchange: e => { r.to = e.target.value || r.to; store.save(); } });
        const cat = select(cats.map(c => [c.id, c.emoji + ' ' + c.name]), r.cat, { 'aria-label': 'Categoría (franja ' + (i + 1) + ')', onchange: e => { r.cat = e.target.value; store.save(); } });
        return h('div', { class: 'row time-board' }, h('span', { text: 'De' }), from, h('span', { text: 'a' }), to, cat,
          h('button', { type: 'button', class: 'btn small danger', 'aria-label': 'Quitar franja ' + (i + 1), text: '✕', onclick: () => { d.timeBoards.splice(i, 1); store.save(); drawTB(); } }));
      }));
      if (!d.timeBoards.length) box.append(h('p', { class: 'muted', text: 'No hay franjas. Comunicar se abre en la última categoría usada.' }));
    };
    drawTB();
    return h('div', { class: 'card stack' }, h('h2', { text: '🕒 Tablero según la hora' }),
      h('p', { class: 'muted', text: 'Al abrir Comunicar dentro de una franja se muestra su categoría (por ejemplo, Comida de 13:00 a 14:30). Si la persona cambia de categoría, se respeta hasta la franja siguiente.' }),
      box, h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', text: '➕ Añadir franja', onclick: () => {
        if (d.timeBoards.length >= 12) return toast('Máximo de 12 franjas.', 'warn');
        d.timeBoards.push({ from: '13:00', to: '14:30', cat: (cats.find(c => /comid/i.test(c.name)) || cats[0])?.id || '' }); store.save(); drawTB(); } })));
  }
  function roles() {
    const box = h('div', { class: 'card stack' }, h('h2', { text: 'Roles' }),
      h('p', { text: 'Usuario: comunicar, agenda, rutinas, juegos, emociones y ayuda. Familia: además edita contenidos, perfiles, copias y ve el seguimiento. Profesional (logopeda, terapeuta): edita contenidos, crea y evalúa objetivos y exporta informes. Profesor: crea y evalúa objetivos, usa el panel de clase y exporta informes de alumno y de clase; puede crear perfiles de alumnos, pero no borrarlos, hacer copias ni cambiar ajustes.' }),
      h('p', { class: 'muted', text: 'Si no hay PIN profesional ni de profesor, la familia también gestiona los objetivos. La sesión de familia/profesional se cierra sola tras 10 minutos sin uso. Tras 5 intentos fallidos se bloquea temporalmente.' }),
      h('p', { class: 'muted', text: 'El PIN protege el acceso desde la app; no cifra los datos del dispositivo.' }));
    // Espacios: qué se abre al encender la app
    const start = select([['ask', 'Preguntar quién la usa (alumno, familia o profesorado)'], ['alumno', 'Directamente el espacio del alumno (tablet solo para él o ella)']], startSpace(), { 'aria-label': 'Al abrir la app' });
    start.addEventListener('change', async () => { await setStartSpace(start.value); toast('Guardado.'); });
    body.append(h('div', { class: 'card stack' }, h('h2', { text: 'Espacios' }),
      h('p', { text: 'Cada uno tiene su espacio: el alumno entra sin PIN; la familia y el profesorado, cada uno con su PIN. Para cambiar, pulsa el botón de arriba (⇄).' }),
      field('Al abrir la app', start)));
    body.append(box);
    for (const role of ['familia', 'profesional', 'profesor']) {
      const canEdit = auth.role === 'familia' || auth.role === role;
      box.append(h('div', { class: 'list-item' }, h('div', { class: 'grow' }, h('strong', { text: ROLES[role].icon + ' PIN de ' + ROLES[role].label }), h('div', { class: 'muted', text: auth.hasPin(role) ? 'Configurado' : 'Sin configurar' })),
        canEdit ? h('button', { type: 'button', class: 'btn small primary', text: auth.hasPin(role) ? 'Cambiar' : 'Crear', onclick: () => setPin(role) }) : null,
        canEdit && auth.hasPin(role) ? h('button', { type: 'button', class: 'btn small danger', text: 'Quitar', onclick: async () => {
          if (role === 'familia' && (auth.hasPin('profesional') || auth.hasPin('profesor'))) return toast('Quita primero los PIN de profesional y profesor.', 'warn');
          if (await confirmDialog('Quitar PIN', 'Cualquiera podrá entrar en ' + ROLES[role].label + '.', 'Quitar', true)) { await auth.removePin(role); draw(); } } }) : null));
    }
  }
  async function setPin(role) {
    if ((role === 'profesional' || role === 'profesor') && !auth.hasPin('familia')) return toast('Crea primero el PIN de familia: sin él nadie podría gestionar perfiles ni copias.', 'warn');
    const a = h('input', { type: 'password', inputmode: 'numeric', maxlength: 8, class: 'pin-input', 'aria-label': 'Nuevo PIN', autocomplete: 'new-password' });
    const b = h('input', { type: 'password', inputmode: 'numeric', maxlength: 8, class: 'pin-input', 'aria-label': 'Repite el PIN', autocomplete: 'new-password' });
    const r = await modal('PIN de ' + ROLES[role].label, h('div', { class: 'stack' }, h('p', { text: 'Entre 4 y 8 números. No uses fechas evidentes.' }), field('Nuevo PIN', a), field('Repite el PIN', b)),
      [{ label: 'Cancelar', value: null }, { label: 'Guardar', submit: true, kind: 'primary', collect: () => 'ok' }]);
    if (!r) return;
    if (a.value !== b.value) return toast('Los PIN no coinciden.', 'warn');
    try { await auth.setPin(role, a.value); toast('PIN guardado.'); draw(); } catch (e) { toast(e.message, 'warn'); }
  }
  function copias() {
    // Descargar todo lo que la app usa sin internet y no va dentro de la APK.
    const pack = h('section', { class: 'card stack', 'aria-label': 'Descargar todo' }, h('h2', { text: '📦 Descargar todo (para usar sin internet)' }), h('p', { class: 'muted', text: 'Comprobando…' }));
    body.append(pack);
    import('../core/fullpack.js').then(async fp => {
      const st = (await fp.status()).filter(x => x.can);
      if (!st.length) return pack.replaceChildren(pack.firstChild, h('p', { class: 'muted', text: 'Esta copia de la app (ligera) no puede descargar la voz natural, el dictado ni la IA.' }));
      pack.replaceChildren(pack.firstChild,
        h('ul', { class: 'pack-list' }, ...st.map(x => h('li', { class: 'pack-row' }, h('span', { class: 'grow', text: x.name + ' · ' + x.mb + ' MB' + (x.optional ? ' (opcional)' : '') }), h('strong', { text: x.done ? '✅ Ya está' : 'Falta' })))),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', text: '⬇️ Descargar todo', onclick: async () => { await fp.openDialog(); draw(); } })));
    });
    if (!auth.can('backup')) { body.append(h('p', { class: 'empty', text: 'Las copias de seguridad las gestiona el rol familia.' })); return; }
    const file = h('input', { type: 'file', accept: 'application/json,.json', class: 'visually-hidden', id: 'imp-file' });
    const usage = h('p', { class: 'muted' });
    store.storageEstimate().then(e => { if (e?.usage) usage.textContent = 'Espacio usado: ' + (e.usage / 1e6).toFixed(1) + ' MB' + (e.quota ? ' de ' + (e.quota / 1e6).toFixed(0) + ' MB disponibles' : ''); });
    const stamp = () => new Date().toISOString().slice(0, 10);
    const encToggle = h('input', { type: 'checkbox' }); encToggle.checked = true;
    async function doExport(ids, base) {
      try {
        let text = JSON.stringify(await store.exportBackup(ids || undefined)), name = base + '.json';
        if (encToggle.checked) {
          const a = h('input', { type: 'password', autocomplete: 'new-password', name: 'a' }), b = h('input', { type: 'password', autocomplete: 'new-password', name: 'b' });
          const ok = await modal('Contraseña de la copia', h('div', { class: 'stack' }, h('p', { text: 'Mínimo 8 caracteres. Apúntala en un lugar seguro: si se olvida, la copia no se puede recuperar.' }),
            field('Contraseña', a), field('Repite la contraseña', b)), [{ label: 'Cancelar', value: null }, { label: 'Cifrar y guardar', submit: true, kind: 'primary', collect: () => 'ok' }]);
          if (!ok) return;
          if (a.value !== b.value) return toast('Las contraseñas no coinciden.', 'warn');
          const err = checkPassword(a.value); if (err) return toast(err, 'warn');
          text = await encryptText(text, a.value); name = base + '.cifrada.json';
        }
        await saveFile(name, text);
        store.meta.lastExport = new Date().toISOString(); await store.saveMeta();
      } catch (e) { if (!/cancel/i.test(e?.message)) toast('No se pudo exportar: ' + e.message, 'error'); }
    }
    file.onchange = async () => {
      const f = file.files[0]; file.value = '';
      if (!f) return;
      if (f.size > 85e6) return toast('El archivo es demasiado grande.', 'error');
      let text = await f.text();
      let encObj = null; try { const o = JSON.parse(text); if (isEncrypted(o)) encObj = o; } catch { /* lo valida parseBackup */ }
      if (encObj) {
        const pw = h('input', { type: 'password', autocomplete: 'off', name: 'pw' });
        const ok = await modal('Copia cifrada', field('Contraseña de la copia', pw), [{ label: 'Cancelar', value: null }, { label: 'Descifrar', submit: true, kind: 'primary', collect: () => 'ok' }]);
        if (!ok) return;
        try { text = await decryptText(encObj, pw.value); } catch (e) { return toast(e.message, 'error'); }
      }
      const parsed = store.parseBackup(text);
      if (!parsed.ok) return toast(parsed.error, 'error');
      const names = parsed.data.profiles.map(p => p.meta.name).join(', ');
      const mode = await modal('Importar copia', h('div', { class: 'stack' },
        h('p', { text: 'Copia del ' + fmtDate(parsed.data.createdAt) + ' con ' + parsed.data.profiles.length + ' perfil/es: ' + names + '.' }),
        parsed.rejected ? h('p', { class: 'error', text: parsed.rejected + ' archivos no válidos se han descartado.' }) : null,
        parsed.legacy ? h('p', { class: 'muted', text: 'Es una copia de la versión anterior de PICTOMARU; se convertirá al nuevo formato.' }) : null,
        h('p', { class: 'muted', text: 'Antes de importar se guarda una copia interna del estado actual.' })),
        [{ label: 'Cancelar', value: null }, { label: 'Reemplazar todo', value: 'replace', kind: 'danger' }, { label: 'Añadir como perfiles nuevos', value: 'add', kind: 'primary' }]);
      if (!mode) return;
      if (mode === 'replace' && !(await confirmDialog('Reemplazar todo', 'Se sustituirán todos los perfiles actuales por los de la copia.', 'Reemplazar', true))) return;
      try { const added = await store.importBackup(parsed, mode); toast('Importados ' + added.length + ' perfil/es.'); } catch (e) { toast('Error al importar: ' + e.message, 'error'); }
    };
    const snaps = h('ul', { class: 'list' }, h('li', { class: 'muted', text: 'Cargando…' }));
    store.listSnapshots().then(list => {
      snaps.replaceChildren(...(list.length ? list.map(sn => h('li', { class: 'list-item' }, h('div', { class: 'grow' }, h('strong', { text: fmtDate(sn.createdAt) }), h('div', { class: 'muted', text: sn.reason + ' · ' + sn.profiles.join(', ') })),
        h('button', { type: 'button', class: 'btn small', text: 'Restaurar', onclick: async () => {
          if (!(await confirmDialog('Restaurar copia interna', 'Se volverá al estado del ' + fmtDate(sn.createdAt) + '. Antes se guardará el estado actual.', 'Restaurar', true))) return;
          try { await store.restoreSnapshot(sn.key); toast('Copia restaurada.'); } catch (e) { toast('No se pudo restaurar: ' + e.message, 'error'); } } })))
        : [h('li', { class: 'empty', text: 'Aún no hay copias internas.' })]));
    });
    body.append(
      h('div', { class: 'card stack' }, h('h2', { text: 'Exportar copia de seguridad' }),
        h('p', { text: 'Incluye perfiles, tableros, fotos, grabaciones, agenda, rutinas, diario y seguimiento. No incluye los PIN.' }),
        h('label', { class: 'switch' }, encToggle, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: 'Cifrar la copia con contraseña (recomendado)' })),
        h('p', { class: 'muted', text: 'Cifrada: AES-256-GCM con la contraseña que elijas; sin ella nadie (ni tú) podrá abrirla. Sin cifrar: cualquiera que tenga el archivo puede leer los datos.' }),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn primary', text: '💾 Exportar todos los perfiles', onclick: () => doExport(null, 'pictomaru-copia-' + stamp()) }),
          h('button', { type: 'button', class: 'btn', text: '👤 Solo ' + store.profile.name, onclick: () => doExport([store.meta.active], 'pictomaru-' + store.profile.name.replace(/[^\w-]+/g, '_') + '-' + stamp()) })),
        isNative() ? h('p', { class: 'muted', text: 'En Android se abrirá «Compartir»: elige Drive, Archivos o la app donde quieras guardarla.' }) : null),
      h('div', { class: 'card stack' }, h('h2', { text: 'Importar copia' }),
        h('p', { class: 'muted', text: 'Se comprueba el formato, el tamaño (máx. 200 MB) y cada imagen, audio y vídeo antes de guardar nada.' }),
        h('div', { class: 'row' }, h('label', { class: 'btn', for: 'imp-file', text: '📂 Elegir archivo de copia' }), file, h('a', { class: 'btn', href: '#/transfer', text: '📦 Pasar materiales o alumnos a otra tablet' }))),
      h('div', { class: 'card stack' }, h('h2', { text: '🔐 Proteger los datos de este dispositivo' }),
        h('p', { text: store.meta.vault ? 'Activado: todos los perfiles (también los nombres y las aulas), fotos, grabaciones y copias internas están cifrados (AES-256-GCM). Se pide la contraseña al abrir la app y tras 15 minutos en segundo plano.' : 'Desactivado. Si lo activas, todo lo guardado se cifra con una contraseña que se pedirá al abrir la app.' }),
        h('p', { class: 'muted', text: 'Importante: si se olvida la contraseña, los datos no se pueden recuperar. Exporta antes una copia de seguridad. Pensado para que lo gestione un adulto.' }),
        store.meta.vault
          ? h('button', { type: 'button', class: 'btn', text: '🔓 Quitar la protección', onclick: async () => {
              if (!(await confirmDialog('Quitar la protección', 'Los datos volverán a guardarse sin cifrar en este dispositivo.', 'Quitar', true))) return;
              try { await store.flush(); await vault.disable(store); toast('Protección desactivada.'); } catch (er) { toast('No se pudo quitar del todo: ' + er.message, 'error'); }
              draw(); } })
          : h('button', { type: 'button', class: 'btn primary', text: '🔐 Activar protección con contraseña', onclick: async () => {
              const a = h('input', { type: 'password', autocomplete: 'new-password', name: 'va' }), b = h('input', { type: 'password', autocomplete: 'new-password', name: 'vb' });
              const ok = await modal('Contraseña del dispositivo', h('div', { class: 'stack' }, h('p', { text: 'Mínimo 8 caracteres. Apúntala en un lugar seguro: sin ella no se pueden abrir los datos.' }),
                field('Contraseña', a), field('Repite la contraseña', b)), [{ label: 'Cancelar', value: null }, { label: 'Cifrar ahora', submit: true, kind: 'primary', collect: () => 'ok' }]);
              if (!ok) return;
              if (a.value !== b.value) return toast('Las contraseñas no coinciden.', 'warn');
              const e = vault.validate(a.value); if (e) return toast(e, 'warn');
              toast('Cifrando los datos…'); await store.flush();
              try { await vault.enable(store, a.value); toast('Datos protegidos.'); } catch (er) { toast('No se pudo activar: ' + er.message, 'error'); }
              draw(); } })),
      h('div', { class: 'card stack' }, h('h2', { text: 'Copias internas automáticas' }),
        h('p', { class: 'muted', text: 'Se guardan en este dispositivo una vez al día y antes de eliminar perfiles, importar o restablecer. Se conservan las 4 últimas. No protegen si se desinstala la app o se pierde el dispositivo.' }),
        h('button', { type: 'button', class: 'btn', text: '📸 Crear copia interna ahora', onclick: async () => { await store.snapshot('manual'); toast('Copia interna creada.'); draw(); } }), snaps,
        h('button', { type: 'button', class: 'btn small danger', text: '🗑️ Quitar las copias internas', onclick: async () => {
          if (!(await confirmDialog('Quitar las copias internas', 'Se eliminan las copias internas de este dispositivo, que también pueden tener datos de perfiles ya eliminados. Los datos actuales no cambian.', 'Quitar', true))) return;
          const n = await store.deleteSnapshots(); toast(n + (n === 1 ? ' copia eliminada.' : ' copias eliminadas.')); draw(); } })),
      h('div', { class: 'card stack' }, h('h2', { text: 'Almacenamiento' }), usage,
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', text: '🧹 Liberar fotos y audios sin usar', onclick: async () => { const n = await store.cleanupMedia(); toast(n + ' archivos eliminados.'); } }),
          h('button', { type: 'button', class: 'btn danger', text: '⚠️ Restablecer la aplicación', onclick: async () => {
            if (!(await confirmDialog('Restablecer PICTOMARU', 'Se borrarán todos los perfiles y datos de este dispositivo.', 'Continuar', true))) return;
            const wipe = h('input', { type: 'checkbox', name: 'wipe' });
            const ok = await modal('¿Seguro?', h('div', { class: 'stack' }, h('p', { text: 'Antes de borrar se guarda una copia interna, por si ha sido un error. Las copias internas siguen en este dispositivo.' }),
              h('label', { class: 'check' }, wipe, h('span', { text: 'Eliminar también las copias internas (no se podrá recuperar nada)' }))),
              [{ label: 'Cancelar', value: null }, { label: 'Borrar todo', submit: true, kind: 'danger', collect: () => (wipe.checked ? 'wipe' : 'ok') }]);
            if (!ok) return;
            auth.lock(); await store.resetAll({ wipe: ok === 'wipe' }); import('../core/linknotify.js').then(m => m.configure()).catch(() => {}); toast('Aplicación restablecida.'); } }))));
  }
  function secciones() {
    const names = { communicate: '💬 Comunicar', help: '🆘 Pedir ayuda', agenda: '📅 Agenda', routines: '🪜 Rutinas', emotions: '😊 Emociones', games: '🧩 Juegos',
      timer: '⏳ Temporizador', stories: '📖 Historias sociales', practice: '🛒 Practicar', choices: '↔️ Elegir', motivation: '🏅 Motivación', diary: '📒 Cuaderno (Hoy he…)', countdown: '🎉 Cuenta atrás', tales: '📚 Cuentos', lists: '📝 Listas', calm: '🧘 Calma' };
    body.append(h('div', { class: 'card stack' }, h('h2', { text: 'Secciones visibles para ' + store.profile.name }),
      h('p', { class: 'muted', text: 'Oculta lo que no necesite para simplificar el inicio. Familia y profesionales siguen viendo todo.' }),
      h('div', { class: 'grid-2' }, MODULES.map(id => toggle(names[id], !s.hiddenModules.includes(id), v => set('hiddenModules', v ? s.hiddenModules.filter(m => m !== id) : [...s.hiddenModules, id]))))),
      h('div', { class: 'card stack' }, h('h2', { text: 'Modo bloqueado' }),
        h('p', { text: 'La persona usuaria solo puede usar Comunicar y Pedir ayuda. Para salir hay que tocar 🔒 e introducir el PIN.' }),
        auth.anyPin() ? toggle('Activar modo bloqueado en este perfil', s.locked, v => { set('locked', v); toast(v ? 'Se aplicará al salir del modo familia/profesional.' : 'Modo bloqueado desactivado.'); })
          : h('p', { class: 'error', text: 'Configura antes un PIN (pestaña Roles y PIN); sin PIN cualquiera podría salir.' }),
        h('p', { class: 'muted', text: 'Para impedir también salir de la app, usa la «Fijación de pantalla» de Android (Ajustes → Seguridad → Fijar aplicaciones).' })),
      gamesTimeCard(), shortcutsCard());
  }
  // Tiempo de juegos: límite diario y horario (Comunicar, Pedir ayuda y Calma nunca se limitan).
  function gamesTimeCard() {
    const today = Math.round((store.data.gameTime[todayKey()] || 0) / 60);
    const from = h('input', { type: 'time', value: s.gamesFrom, 'aria-label': 'Juegos desde', onchange: e => set('gamesFrom', e.target.value) });
    const to = h('input', { type: 'time', value: s.gamesTo, 'aria-label': 'Juegos hasta', onchange: e => set('gamesTo', e.target.value) });
    return h('div', { class: 'card stack' }, h('h2', { text: '⏱️ Tiempo de juegos' }),
      h('p', { class: 'muted', text: 'Solo limita los Juegos. Comunicar, Pedir ayuda, Calma y el resto nunca se bloquean: comunicarse siempre está permitido.' }),
      field('Máximo al día', select([[0, 'Sin límite'], [10, '10 minutos'], [15, '15 minutos'], [20, '20 minutos'], [30, '30 minutos'], [45, '45 minutos'], [60, '1 hora'], [90, '1 hora y media'], [120, '2 horas']], s.gamesLimit, { onchange: e => set('gamesLimit', Number(e.target.value)) })),
      h('div', { class: 'row time-board' }, h('span', { text: 'Horario: de' }), from, h('span', { text: 'a' }), to,
        h('button', { type: 'button', class: 'btn small', text: 'Sin horario', onclick: () => { set('gamesFrom', ''); set('gamesTo', ''); from.value = ''; to.value = ''; } })),
      h('p', { class: 'muted', text: 'Hoy: ' + today + ' min jugados. Al acabar el tiempo aparece «Ahora toca descansar» con accesos a Comunicar, Cuentos y Calma; un adulto puede dar 15 minutos más.' }));
  }
  // Accesos directos en el escritorio de Android.
  function shortcutsCard() {
    const pin = (route, label) => h('button', { type: 'button', class: 'btn', text: '➕ ' + label, onclick: async () => {
      try { const r = await plugin('ApkInstaller').pinShortcut({ route, label }); toast(r?.requested ? 'Android te pedirá confirmar dónde poner el icono «' + label + '».' : 'El escritorio no aceptó el acceso directo.', r?.requested ? 'ok' : 'warn'); }
      catch (e) { toast(e?.message || 'No se pudo añadir el acceso directo.', 'error'); } } });
    return h('div', { class: 'card stack' }, h('h2', { text: '📱 Accesos directos' }),
      h('p', { text: 'Mantén pulsado el icono de PICTOMARU en la tablet: aparecen «Pedir ayuda» y «Comunicar», que abren directamente esa pantalla y se pueden arrastrar al escritorio.' }),
      isNative() && hasPlugin('ApkInstaller')
        ? h('div', { class: 'row' }, pin('help', 'Pedir ayuda'), pin('communicate', 'Comunicar'))
        : h('p', { class: 'muted', text: 'Los botones para añadir el icono al escritorio solo funcionan en la app de Android.' }));
  }
  function ficha() {
    const c = store.data.card;
    const inp = (k, label, props = {}) => { const i = h(props.multi ? 'textarea' : 'input', { maxlength: props.max || 80, rows: 4, inputmode: props.tel ? 'tel' : null, onchange: e => { c[k] = e.target.value.trim(); store.save(); } }); i.value = c[k]; return field(label, i, props.hint); };
    body.append(h('div', { class: 'card stack' }, h('h2', { text: 'Ficha para quien me ayude' }),
      h('p', { class: 'muted', text: 'Se muestra en «Pedir ayuda» para que otra persona sepa cómo ayudar o a quién llamar. Escribe solo lo necesario: será visible para cualquiera que vea la pantalla.' }),
      toggle('Mostrar la ficha en «Pedir ayuda»', c.show, v => { c.show = v; store.save(); }),
      inp('name', 'Me llamo'), inp('contactName', 'Persona de contacto'), inp('phone', 'Teléfono de contacto', { tel: true, max: 30 }), inp('phone2', 'Otro teléfono', { tel: true, max: 30 }),
      inp('notes', 'Cómo ayudarme', { multi: true, max: 600, hint: 'Ej.: Me comunico con pictogramas. Háblame despacio. Tengo alergia a… (opcional).' })));
  }
  function acerca() {
    const upMsg = h('p', { role: 'status', class: 'muted' });
    const upBtn = h('button', { type: 'button', class: 'btn primary', text: '🔄 Buscar actualizaciones', onclick: async () => {
      upMsg.textContent = 'Comprobando…'; upBtn.disabled = true;
      const r = await checkUpdate(); upBtn.disabled = false;
      store.meta.lastUpdateCheck = new Date().toISOString(); store.meta.updateAvailable = r.status === 'available' ? { version: r.version, url: r.url } : null; store.saveMeta();
      upMsg.replaceChildren();
      if (r.status === 'available') upMsg.append('Hay una versión nueva: ' + r.version + '. ', h('button', { type: 'button', class: 'btn small primary', text: '⬇️ Descargar e instalar', onclick: async e => { const b = e.currentTarget; b.disabled = true; try { const res = await installUpdate(r.url, p => { if (p >= 0) b.textContent = 'Descargando… ' + p + ' %'; }); if (res.mode === 'permission') toast('Activa «Permitir de esta fuente» para PICTOMARU y vuelve a pulsar.', 'warn'); } catch (err) { toast(err.message || 'No se pudo descargar.', 'error'); } b.disabled = false; b.textContent = '⬇️ Descargar e instalar'; } }),
        h('span', { class: 'hint', text: ' Android pedirá confirmar la instalación. Los datos se conservan.' }));
      else upMsg.textContent = ({ play: 'Esta copia es de Google Play: las actualizaciones llegan solas desde la tienda (versión ' + APP_VERSION + ').', current: 'Tienes la última versión (' + APP_VERSION + ').', offline: 'Sin conexión: no se ha podido comprobar.',
        private: 'No se puede comprobar automáticamente porque las versiones del proyecto no son públicas. Descarga la nueva APK desde GitHub Releases.', error: 'No se pudo comprobar ahora. Inténtalo más tarde.' })[r.status];
    } });
    const autoT = toggle('Buscar actualizaciones al abrir la app y ofrecer instalarlas', store.meta.updateCheck !== false, v => { store.meta.updateCheck = v; store.saveMeta(); });
    // Opinión: se prepara un texto con datos técnicos (sin datos personales) para enviarlo como quieras o publicarlo en GitHub.
    const info = () => 'PICTOMARU ' + APP_VERSION + (buildInfo.lite ? ' (ligera)' : '') + ' · ' + (isNative() ? 'Android' : 'navegador') + ' · pantalla ' + screen.width + '×' + screen.height + ' · voz: ' + speech.engine + ' · ' + navigator.userAgent.replace(/\s+/g, ' ').slice(0, 160);
    const opinion = h('textarea', { rows: 3, maxlength: 1500, 'aria-label': '¿Qué mejorarías?', placeholder: 'Qué te ha gustado, qué falla o qué echarías en falta. No escribas datos personales del niño o la niña.' });
    const msg = () => '¿Qué mejorarías en PICTOMARU?\n\n' + (opinion.value.trim() || '(escribe aquí tu opinión)') + '\n\n— Datos técnicos (sin datos personales): ' + info();
    body.append(h('div', { class: 'card stack' }, h('h2', { text: '💬 ¿Qué mejorarías?' }),
      h('p', { class: 'muted', text: 'Tu opinión ayuda a mejorar la app. Se añade la versión, el tipo de dispositivo y la voz, nada más. La app no envía nada por sí sola: tú eliges cómo mandarlo.' }), opinion,
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn primary', text: '📤 Enviar (WhatsApp, correo…)', onclick: async () => { try { if (!(await shareText(msg()))) { await navigator.clipboard?.writeText(msg()); toast('Copiado: pégalo donde quieras.'); } } catch (e) { if (e?.name !== 'AbortError') toast('No se pudo compartir.', 'error'); } } }),
        h('a', { class: 'btn', target: '_blank', rel: 'noopener', text: '🐙 Abrir en GitHub', href: '#', onclick: e => { e.currentTarget.href = 'https://github.com/blazcamruben/pictomaru/issues/new?title=' + encodeURIComponent('Opinión: ' + (opinion.value.trim().slice(0, 60) || 'sugerencia')) + '&body=' + encodeURIComponent(msg()); } })),
      h('p', { class: 'muted', text: 'GitHub necesita una cuenta gratuita y lo que escribas allí es público.' })),
      h('div', { class: 'card stack' }, h('h2', { text: '🧭 Visita guiada' }), h('p', { class: 'muted', text: 'Un recorrido corto por las partes principales para familias y profesionales.' }),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', text: '▶ Repetir la visita guiada', onclick: () => { location.hash = '#/home'; setTimeout(() => startTour(true), 500); } }))));
    body.append(h('div', { class: 'card stack' }, h('h2', { text: 'Actualizaciones' }),
      h('p', { class: 'muted', text: 'Versión instalada: ' + APP_VERSION + '. Al abrir la app se busca si hay versión nueva. Si la hay, PICTOMARU la descarga y Android te pide confirmar la instalación (Android no deja que una app se instale sin preguntar). Los datos se conservan.' }),
      h('div', { class: 'row' }, upBtn), upMsg, autoT));
    body.append(h('div', { class: 'card stack' }, h('h2', { text: 'PICTOMARU ' + APP_VERSION }), h('p', { text: 'Cada imagen, una voz. Comunicación aumentativa, rutinas, emociones y aprendizaje para todas las edades.' }),
      h('p', { class: 'muted', text: 'Plataforma: ' + (isNative() ? 'Android' : 'navegador') + ' · Voz: ' + speech.engine + ' · Recordatorios del sistema: ' + (notifications.available() ? 'sí' : 'no') + ' · Pictogramas incluidos: ' + bundledCount() })),
      h('div', { class: 'card stack' }, h('h2', { text: 'Software libre' }), h('p', { text: 'PICTOMARU es software libre con licencia GNU GPL v3 o posterior. Código fuente: https://github.com/blazcamruben/pictomaru. Voz natural incluida: modelo Piper «es_ES-davefx-medium» en castellano (MIT) con grabaciones del proyecto OHF-Voice voice-datasets (CC0) y ONNX Runtime Web (MIT). Voz robótica y fonemas: eSpeak NG (GPL v3 o posterior), https://github.com/espeak-ng/espeak-ng.' })),
      h('div', { class: 'card stack' }, h('h2', { text: 'Pictogramas ARASAAC' }),
        h('p', { text: 'Los símbolos pictográficos utilizados son propiedad del Gobierno de Aragón y han sido creados por Sergio Palao para ARASAAC (https://arasaac.org), que los distribuye bajo Licencia Creative Commons BY-NC-SA 4.0.' })),
      h('div', { class: 'card stack' }, h('h2', { text: 'Privacidad' }),
        h('ul', {}, h('li', { text: 'Sin cuenta, los datos se quedan en este dispositivo. La cuenta vinculada es opcional: el cuaderno y las fotos salen cifrados y el servidor no puede leerlos.' }),
          h('li', { text: 'Casa y cole puede usar ntfy.sh (sin cuenta) para mensajes ya cifrados. La cámara solo se abre al escanear un QR y el micrófono al dictar o grabar.' }),
          h('li', { text: store.meta.vault ? 'Los datos de este dispositivo están cifrados con contraseña (AES-256-GCM).' : 'Los datos de este dispositivo no están cifrados (se puede activar en Copias → Proteger los datos). El PIN impide entrar desde la app en la configuración y el seguimiento, pero no protege frente a alguien con acceso técnico al dispositivo.' }),
          h('li', { text: 'Las copias e informes exportados quedan fuera de la app: custódialos de forma confidencial.' })),
        h('a', { class: 'btn', href: '#/account', text: 'Cuenta vinculada (opcional)' })),
      h('div', { class: 'card stack' }, h('h2', { text: 'Aviso' }), h('p', { text: 'PICTOMARU es una herramienta de apoyo. No es un producto sanitario ni sustituye la valoración profesional. La pantalla de ayuda no avisa automáticamente a nadie: en una emergencia, llama al 112.' })));
  }
  draw();
}
