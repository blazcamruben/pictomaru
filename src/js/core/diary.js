// Cuaderno casa-colegio: convierte la actividad de un día en pictogramas y en una frase («Hoy he hecho…»).
// Sin dependencias del DOM para poder probarlo con node --test.
import { EMOTIONS } from '../data/defaults.js';
const todayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

const GAME_NAMES = ['Memoria', 'Asociación', 'Secuencias', 'Categorías', 'Emociones'];

// Lo hecho en un día, como pictogramas. Exportada para las pruebas.
export function diaryEntries(d, key) {
  const out = [], seen = new Set();
  const add = (group, label, pic = {}) => { const k = label.toLowerCase(); if (!label || seen.has(k)) return; seen.add(k); out.push({ group, label, emoji: pic.emoji || '📌', kw: pic.kw || '', img: pic.img || '' }); };
  for (const id of d.agendaDone[key] || []) { const it = d.agenda.find(a => a.id === id); if (it) add('agenda', it.title, it); }
  const acts = d.activity.filter(a => todayKey(new Date(a.at)) === key).reverse();
  let frases = 0;
  for (const a of acts) {
    if (a.type === 'rutina') { const r = d.routines.find(x => x.name === a.detail); add('rutina', a.detail, { emoji: r?.emoji || '🪜', img: r?.steps[0]?.img, kw: r?.steps[0]?.kw }); }
    else if (a.type === 'historia') { const st = d.stories.find(x => x.title === a.detail); add('historia', 'Leer «' + a.detail + '»', { emoji: st?.emoji || '📖', img: st?.steps[0]?.img }); }
    else if (a.type === 'juego') { const g = GAME_NAMES.find(n => a.detail.startsWith(n)); if (g) add('juego', 'Jugar a ' + g.toLowerCase(), { emoji: '🧩', kw: 'jugar' }); }
    else if (a.type === 'practica') add('practica', 'Practicar: ' + a.detail.replace(/^Frase: /, ''), { emoji: '🛒' });
    else if (a.type === 'recompensa') add('motivacion', 'Conseguir ' + a.detail, { emoji: '🏅' });
    else if (a.type === 'frase') frases++;
  }
  if (frases) add('comunicar', frases === 1 ? 'Decir 1 frase con pictogramas' : 'Decir ' + frases + ' frases con pictogramas', { emoji: '💬', kw: 'hablar' });
  for (const m of d.moods.filter(x => todayKey(new Date(x.at)) === key)) { const e = EMOTIONS.find(x => x.id === m.emotion); if (e) add('emocion', 'Me he sentido ' + e.label.toLowerCase(), e); }
  return out;
}
export function diaryText(key, entries) {
  const when = key === todayKey() ? 'Hoy' : 'El ' + new Date(key + 'T12:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const did = entries.filter(x => x.group !== 'emocion').map(x => x.label.charAt(0).toLowerCase() + x.label.slice(1));
  const felt = entries.filter(x => x.group === 'emocion').map(x => x.label.replace('Me he sentido ', ''));
  let t = did.length ? when + ' he hecho: ' + did.join(', ') + '.' : when + ' no hay actividades registradas.';
  if (felt.length) t += ' Me he sentido ' + felt.join(' y ') + '.';
  return t;
}

