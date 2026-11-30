// Síntesis de voz: en Android usa el motor de voz nativo (plugin TextToSpeech), porque el WebView
// no garantiza speechSynthesis. En navegador usa la Web Speech API. Los audios grabados se reproducen tal cual.
import { plugin, hasPlugin, isNative } from './native.js';
import { LANGS } from '../data/languages.js';
import { espeakAvailable, espeakSpeak, espeakStop } from './espeak.js';
import { piperAvailable, piperSpeak, piperStop, piperWarmup } from './piper.js';
import { playEncoded } from './audio.js';
const tts = s => LANGS[s?.lang]?.tts || 'es-ES';

let current = null;
let nativeLangs = null;   // idiomas del motor de voz de Android (se consultan una vez)
const wait = ms => new Promise(r => setTimeout(r, ms));
async function nativeLanguages() {
  if (nativeLangs?.length) return nativeLangs;
  try { nativeLangs = ((await plugin('TextToSpeech').getSupportedLanguages()).languages || []).map(String); } catch { nativeLangs = []; }
  return nativeLangs;
}
// Voz predeterminada: si la familia no ha elegido ninguna, se usa la mejor voz instalada del idioma
// (mismo país antes que otra variante, voz sin internet antes que la de red). Se elige una vez por idioma.
let nativeVoices = null; const autoPick = {};
async function nativeVoiceList() {
  if (nativeVoices?.length) return nativeVoices;
  try { nativeVoices = ((await plugin('TextToSpeech').getSupportedVoices()).voices || []); } catch { nativeVoices = []; }
  return nativeVoices;
}
export function bestVoice(voices, want) {
  const norm = x => String(x || '').replace('_', '-').toLowerCase(), w = norm(want), pre = w.slice(0, 2);
  let best = -1, score = -1;
  voices.forEach((v, i) => {
    const l = norm(v.lang), name = String(v.name || v.voiceURI || '').toLowerCase();
    if (!(l === w || l.startsWith(pre + '-') || l === pre)) return;
    let sc = l === w ? 100 : 50;
    if (v.localService === true || /local/.test(name)) sc += 20;
    if (/network|red/.test(name) || v.localService === false) sc -= 15;
    if (v.default) sc += 5;
    if (sc > score) { score = sc; best = i; }
  });
  return best;
}
const sameVariant = (a, b) => String(a).replace('_', '-').toLowerCase() === String(b).replace('_', '-').toLowerCase();
// Una voz del sistema elegida a mano en Ajustes se respeta aunque sea de otra variante.
const explicitNative = s => s.voice !== undefined && s.voice !== '' && !/^(piper|espeak)/.test(String(s.voice));
// El idioma pedido (es-ES) puede no estar instalado: se usa la variante disponible más parecida (es-US, es…).
export function pickLang(want, available) {
  if (!available?.length) return want;
  const norm = x => x.replace('_', '-').toLowerCase(), w = norm(want), pre = w.slice(0, 2);
  return available.find(a => norm(a) === w) || available.find(a => norm(a).startsWith(pre + '-')) || available.find(a => norm(a) === pre) || null;
}
let webVoices = [];
function loadVoices() { try { webVoices = speechSynthesis.getVoices() || []; } catch { webVoices = []; } }
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.addEventListener?.('voiceschanged', loadVoices); }

export const speech = {
  get engine() { return isNative() && hasPlugin('TextToSpeech') ? 'native' : ('speechSynthesis' in window ? 'web' : 'none'); },
  async voices(lang = 'es') {
    const re = new RegExp('^' + lang, 'i');
    if (this.engine === 'native') {
      try { const r = await plugin('TextToSpeech').getSupportedVoices(); return (r.voices || []).map((v, i) => ({ id: String(i), name: v.name, lang: v.lang })).filter(v => re.test(v.lang)); } catch { return []; }
    }
    if (this.engine === 'web') { loadVoices(); return webVoices.filter(v => re.test(v.lang)).map(v => ({ id: v.voiceURI, name: v.name, lang: v.lang })); }
    return [];
  },
  async speak(text, s = {}) {
    text = String(text || '').trim();
    if (!text) return;
    this.stop();
    document.dispatchEvent(new CustomEvent('pictomaru:spoken', { detail: { text, lang: s.lang || 'es' } }));
    // Voces incluidas en la app: la natural (IA, Piper) y, como último recurso, la robótica (eSpeak).
    const natural = async () => {
      if (!['es', 'gl'].includes(s.lang || 'es') || !(await piperAvailable())) return false;
      try { await piperSpeak(text, { lang: 'es', rate: s.rate ?? 1, speaker: String(s.voice || '').split(':')[1] }); return true; } catch (e) { console.warn('Voz natural:', e?.message || e); return false; }
    };
    const robotic = async () => {
      if (!(await espeakAvailable())) return false;
      try { await espeakSpeak(text, { lang: s.lang || 'es', rate: s.rate ?? 1, pitch: s.pitch ?? 1 }); return true; } catch (e) { console.warn('Voz incluida:', e?.message || e); return false; }
    };
    // Las pruebas automáticas pueden desactivar el uso automático de las voces incluidas (cargar el modelo es lento).
    const included = async () => !window.__pictomaruNoIncludedVoice && ((await natural()) || (await robotic()));
    if (String(s.voice || '').startsWith('piper')) { if ((await natural()) || (await robotic())) return true; }
    if (s.voice === 'espeak') { if (await robotic()) return true; }
    if (this.engine === 'native') {
      const P = plugin('TextToSpeech'), langs = await nativeLanguages();
      const lang = pickLang(tts(s), langs);
      // Castellano en toda la app: si la tablet solo tiene otra variante de español (p. ej. es-US), se usa la voz castellana incluida.
      if (lang && !sameVariant(lang, tts(s)) && !explicitNative(s) && await included()) return true;
      if (!lang) { if (await included()) return true; notify('No hay voz en ' + (LANGS[s.lang]?.name || 'español') + ' en esta tablet. Ve a Ajustes → Voz y pulsa «Instalar voces».'); return false; }
      const opts = { text, lang, rate: s.rate ?? 1, pitch: s.pitch ?? 1, volume: 1, category: 'playback' };
      if (s.voice !== undefined && s.voice !== '' && /^\d+$/.test(s.voice)) opts.voice = Number(s.voice);
      else {
        const key = tts(s);
        if (autoPick[key] === undefined) autoPick[key] = bestVoice(await nativeVoiceList(), key);
        if (autoPick[key] >= 0) opts.voice = autoPick[key];
      }
      // Reintentos: sin la voz elegida (puede haber cambiado) y tras una pausa (el motor tarda en arrancar la primera vez).
      for (const attempt of [0, 1, 2]) {
        try { await P.speak(opts); return true; }
        catch (e) {
          console.warn('Voz nativa, intento ' + (attempt + 1) + ':', e?.message || e);
          delete opts.voice;
          if (attempt === 1) { nativeLangs = null; const l2 = pickLang(tts(s), await nativeLanguages()); if (l2) opts.lang = l2; }
          await wait(700);
        }
      }
      if (await included()) return true;
      notify(); return false;
    }
    if (this.engine === 'web') {
      loadVoices();
      if (!explicitNative(s) && !webVoices.some(v => sameVariant(v.lang, tts(s))) && await included()) return true;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = tts(s); u.rate = s.rate ?? 1; u.pitch = s.pitch ?? 1;
      if (!webVoices.length) loadVoices();
      const L = tts(s), pre = L.slice(0, 2);
      u.voice = webVoices.find(v => v.voiceURI === s.voice && v.lang.toLowerCase().startsWith(pre)) || webVoices.find(v => v.lang.replace('_', '-').toLowerCase() === L.toLowerCase()) || webVoices.find(v => v.lang.toLowerCase().startsWith(pre)) || null;
      speechSynthesis.speak(u);
      return true;
    }
    if (await included()) return true;
    notify();
    return false;
  },
  // Mensajes grabados: por el AudioContext compartido (ya desbloqueado con el primer toque), así se oyen aunque se lean
  // antes de la base de datos y se pierda el gesto. Si no se puede, se intenta con un elemento <audio>.
  async play(dataURL) {
    this.stop();
    document.dispatchEvent(new CustomEvent('pictomaru:spoken', { detail: { text: '🎙️ Mensaje grabado' } }));
    try { await playEncoded(await (await fetch(dataURL)).arrayBuffer()); return true; }
    catch (e) {
      console.warn('Audio grabado por AudioContext:', e?.message || e);
      try { current = new Audio(dataURL); await current.play(); return true; } catch { notify('No se pudo reproducir el audio. Sube el volumen multimedia.'); return false; }
    }
  },
  // Diagnóstico para Ajustes: motor, idiomas instalados y el idioma que se usará.
  async diagnose(s = {}) {
    const nat = ['es', 'gl'].includes(s.lang || 'es') && await piperAvailable(), inc = nat || await espeakAvailable();
    if (String(s.voice || '').startsWith('piper') && nat) return { engine: 'Voz natural con IA incluida en PICTOMARU (sin internet)', langs: [], using: tts(s), voice: 'Piper', included: true };
    if (s.voice === 'espeak' && await espeakAvailable()) return { engine: 'Voz incluida en PICTOMARU (eSpeak, robótica)', langs: [], using: tts(s), voice: 'eSpeak NG', included: true };
    let r = { engine: 'Ninguno', langs: [], using: null };
    if (this.engine === 'native') {
      nativeLangs = null; nativeVoices = null; delete autoPick[tts(s)];
      const langs = await nativeLanguages(), vs = await nativeVoiceList(), i = bestVoice(vs, tts(s));
      r = { engine: 'Motor de voz de Android', langs, using: pickLang(tts(s), langs), voice: i >= 0 ? (vs[i].name || vs[i].voiceURI) + ' (' + vs[i].lang + ')' : '' };
    } else if (this.engine === 'web') { loadVoices(); const langs = [...new Set(webVoices.map(v => v.lang))]; r = { engine: 'Voz del navegador', langs, using: pickLang(tts(s), langs) }; }
    // Sin voz del idioma en la tablet: se usará la incluida.
    if (r.using && !sameVariant(r.using, tts(s)) && !explicitNative(s) && nat) return { engine: 'Voz natural con IA incluida en PICTOMARU (castellano), porque la voz de la tablet es de otra variante (' + r.using + ')', langs: r.langs, using: tts(s), voice: 'Piper', included: true };
    if (!r.using && inc) return { engine: (nat ? 'Voz natural con IA incluida en PICTOMARU' : 'Voz incluida en PICTOMARU (eSpeak)') + ', porque la tablet no tiene voz en este idioma', langs: r.langs, using: tts(s), voice: nat ? 'Piper' : 'eSpeak NG', included: true };
    return { ...r, includedAvailable: inc };
  },
  // Precarga la voz natural si es la que se va a usar (la primera frase sale antes).
  async warmup(s = {}) {
    if (window.__pictomaruNoIncludedVoice) return;
    const d = await this.diagnose(s);
    if (d.voice === 'Piper') piperWarmup();
  },
  // Voz de Google: las voces de «Servicios de voz de Google» se llaman como es-es-x-eee-local / -network.
  async googleVoices(lang = 'es-ES') {
    if (this.engine !== 'native') return [];
    nativeVoices = null;
    const vs = await nativeVoiceList(), pre = lang.toLowerCase();
    return vs.map((v, i) => ({ ...v, id: String(i) })).filter(v => /^[a-z]{2,3}-[a-z]{2}-x-[a-z0-9]{3,}-(local|network)$/i.test(String(v.name || v.voiceURI || '')) && String(v.lang).replace('_', '-').toLowerCase() === pre)
      .sort((a, b) => /local/.test(b.name) - /local/.test(a.name));
  },
  async openTtsSettings() { if (isNative() && hasPlugin('ApkInstaller')) { try { await plugin('ApkInstaller').openTtsSettings(); return true; } catch { /* sigue */ } } return false; },
  // Voz de Google: ¿está instalada y tiene castellano? (sus voces se llaman «es-es-x-…»)
  async openGoogleTts() { try { await plugin('ApkInstaller').openPlayStore({ id: 'com.google.android.tts' }); return true; } catch { return false; } },
  async googleStatus() {
    if (this.engine !== 'native') return { available: false };
    nativeVoices = null;
    const vs = await nativeVoiceList();
    const g = vs.map((v, i) => ({ ...v, i })).filter(v => /-x-/.test(String(v.voiceURI || '') + ' ' + String(v.name || '')));
    const es = g.filter(v => sameVariant(v.lang, 'es-ES'));
    const loc = v => (/local/.test(String(v.voiceURI || '') + String(v.name || '')) ? 1 : 0);
    const pick = es.sort((a, b) => loc(b) - loc(a))[0];
    return { available: true, installed: g.length > 0, castellano: !!pick, index: pick ? pick.i : -1, name: pick ? (pick.name || pick.voiceURI) : '', all: vs.slice(0, 5).map(v => v.voiceURI + '/' + v.name) };
  },
  async openInstall() { if (this.engine === 'native') { try { await plugin('TextToSpeech').openInstall(); return true; } catch { return false; } } return false; },
  stop() {
    try { current?.pause(); current = null; } catch { /* nada */ }
    espeakStop(); piperStop();
    if (this.engine === 'native') { plugin('TextToSpeech').stop().catch(() => {}); }
    else if (this.engine === 'web') speechSynthesis.cancel();
  }
};
function notify(msg = 'La voz no responde. Ve a Ajustes → Voz: pulsa «Instalar voces» y comprueba que el volumen multimedia está subido.') {
  document.dispatchEvent(new CustomEvent('pictomaru:toast', { detail: { msg, kind: 'warn' } }));
}
