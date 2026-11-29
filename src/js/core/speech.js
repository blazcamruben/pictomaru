// Síntesis de voz: en Android usa el motor de voz nativo (plugin TextToSpeech), porque el WebView
// no garantiza speechSynthesis. En navegador usa la Web Speech API. Los audios grabados se reproducen tal cual.
import { plugin, hasPlugin, isNative } from './native.js';
import { LANGS } from '../data/languages.js';
const tts = s => LANGS[s?.lang]?.tts || 'es-ES';

let current = null;
let nativeLangs = null;   // idiomas del motor de voz de Android (se consultan una vez)
const wait = ms => new Promise(r => setTimeout(r, ms));
async function nativeLanguages() {
  if (nativeLangs?.length) return nativeLangs;
  try { nativeLangs = ((await plugin('TextToSpeech').getSupportedLanguages()).languages || []).map(String); } catch { nativeLangs = []; }
  return nativeLangs;
}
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
    document.dispatchEvent(new CustomEvent('pictomaru:spoken', { detail: { text } }));
    if (this.engine === 'native') {
      const P = plugin('TextToSpeech'), langs = await nativeLanguages();
      const lang = pickLang(tts(s), langs);
      if (!lang) { notify('No hay voz en ' + (LANGS[s.lang]?.name || 'español') + ' en esta tablet. Ve a Ajustes → Voz y pulsa «Instalar voces».'); return false; }
      const opts = { text, lang, rate: s.rate ?? 1, pitch: s.pitch ?? 1, volume: 1, category: 'playback' };
      if (s.voice !== undefined && s.voice !== '' && /^\d+$/.test(s.voice)) opts.voice = Number(s.voice);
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
      notify(); return false;
    }
    if (this.engine === 'web') {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = tts(s); u.rate = s.rate ?? 1; u.pitch = s.pitch ?? 1;
      if (!webVoices.length) loadVoices();
      const L = tts(s), pre = L.slice(0, 2);
      u.voice = webVoices.find(v => v.voiceURI === s.voice && v.lang.toLowerCase().startsWith(pre)) || webVoices.find(v => v.lang.replace('_', '-').toLowerCase() === L.toLowerCase()) || webVoices.find(v => v.lang.toLowerCase().startsWith(pre)) || null;
      speechSynthesis.speak(u);
      return true;
    }
    notify();
    return false;
  },
  play(dataURL) {
    this.stop();
    document.dispatchEvent(new CustomEvent('pictomaru:spoken', { detail: { text: '🎙️ Mensaje grabado' } }));
    try { current = new Audio(dataURL); current.play().catch(() => notify('No se pudo reproducir el audio.')); } catch { notify('No se pudo reproducir el audio.'); }
  },
  // Diagnóstico para Ajustes: motor, idiomas instalados y el idioma que se usará.
  async diagnose(s = {}) {
    if (this.engine === 'native') { nativeLangs = null; const langs = await nativeLanguages(); return { engine: 'Motor de voz de Android', langs, using: pickLang(tts(s), langs) }; }
    if (this.engine === 'web') { loadVoices(); const langs = [...new Set(webVoices.map(v => v.lang))]; return { engine: 'Voz del navegador', langs, using: pickLang(tts(s), langs) }; }
    return { engine: 'Ninguno', langs: [], using: null };
  },
  async openInstall() { if (this.engine === 'native') { try { await plugin('TextToSpeech').openInstall(); return true; } catch { return false; } } return false; },
  stop() {
    try { current?.pause(); current = null; } catch { /* nada */ }
    if (this.engine === 'native') { plugin('TextToSpeech').stop().catch(() => {}); }
    else if (this.engine === 'web') speechSynthesis.cancel();
  }
};
function notify(msg = 'La voz no responde. Ve a Ajustes → Voz: pulsa «Instalar voces» y comprueba que el volumen multimedia está subido.') {
  document.dispatchEvent(new CustomEvent('pictomaru:toast', { detail: { msg, kind: 'warn' } }));
}
