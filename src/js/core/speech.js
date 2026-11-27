// Síntesis de voz: en Android usa el motor de voz nativo (plugin TextToSpeech), porque el WebView
// no garantiza speechSynthesis. En navegador usa la Web Speech API. Los audios grabados se reproducen tal cual.
import { plugin, hasPlugin, isNative } from './native.js';
import { LANGS } from '../data/languages.js';
const tts = s => LANGS[s?.lang]?.tts || 'es-ES';

let current = null;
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
      const opts = { text, lang: tts(s), rate: s.rate ?? 1, pitch: s.pitch ?? 1, volume: 1, category: 'playback' };
      if (s.voice !== undefined && s.voice !== '' && /^\d+$/.test(s.voice)) opts.voice = Number(s.voice);
      try { await plugin('TextToSpeech').speak(opts); return true; }
      catch (e) { if (opts.voice !== undefined) { delete opts.voice; try { await plugin('TextToSpeech').speak(opts); return true; } catch { /* sigue */ } } console.warn(e); notify(); return false; }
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
  stop() {
    try { current?.pause(); current = null; } catch { /* nada */ }
    if (this.engine === 'native') { plugin('TextToSpeech').stop().catch(() => {}); }
    else if (this.engine === 'web') speechSynthesis.cancel();
  }
};
function notify(msg = 'La voz no está disponible. Revisa que el dispositivo tenga instalado un motor de voz en español.') {
  document.dispatchEvent(new CustomEvent('pictomaru:toast', { detail: { msg, kind: 'warn' } }));
}
