// Festivos de España para la agenda: nacionales, autonómicos y de cada isla de Canarias. 2027: Resolución de 8 de octubre
// de 2026 de la Dirección General de Trabajo (BOE-A-2026-21254). Los dos locales de cada municipio y los días no lectivos
// de cada centro no están ahí: se añaden a mano o importando el calendario del cole.
// Para añadir un año: copiar el bloque y revisar cada comunidad con el BOE.
const N = { navidad: ['Día de Navidad', '🎄', 'navidad'], jueves: ['Jueves Santo', '🏠', 'casa'], pascua: ['Lunes de Pascua', '🏠', 'casa'], jose: ['San José', '🏠', 'casa'], agosto: ['Fiesta de agosto', '🏠', 'casa'] };
const all = {
  2026: { es: { '12-25': N.navidad }, region: {}, island: {} },
  2027: {
    es: { '01-01': ['Año Nuevo', '🎉', 'fiesta'], '01-06': ['Día de Reyes', '👑', 'reyes magos'], '03-26': ['Viernes Santo', '🏠', 'casa'], '05-01': ['Día del Trabajo', '🏠', 'casa'], '10-12': ['Fiesta Nacional', '🏠', 'casa'],
      '11-01': ['Todos los Santos', '🏠', 'casa'], '12-06': ['Día de la Constitución', '🏠', 'casa'], '12-08': ['La Inmaculada', '🏠', 'casa'], '12-25': N.navidad },
    region: {
      andalucia: { '03-01': 'Día de Andalucía', '03-25': N.jueves, '08-16': N.agosto }, aragon: { '03-25': N.jueves, '04-23': 'Día de Aragón', '08-16': N.agosto }, asturias: { '03-25': N.jueves, '08-16': N.agosto, '09-08': 'Día de Asturias' },
      baleares: { '03-01': 'Día de las Illes Balears', '03-25': N.jueves, '03-29': N.pascua }, canarias: { '03-25': N.jueves, '08-16': N.agosto }, cantabria: { '03-25': N.jueves, '07-28': 'Día de Cantabria', '09-15': 'La Bien Aparecida' },
      clm: { '03-25': N.jueves, '05-27': 'Corpus Christi', '05-31': 'Día de Castilla-La Mancha' }, cyl: { '03-25': N.jueves, '04-23': 'Día de Castilla y León', '08-16': N.agosto }, cataluna: { '03-29': N.pascua, '06-24': 'San Juan', '09-11': 'Día de Cataluña' },
      valencia: { '03-19': N.jose, '03-29': N.pascua, '10-09': 'Día de la Comunitat Valenciana' }, extremadura: { '03-25': N.jueves, '09-08': 'Día de Extremadura', '10-11': 'Festivo de octubre' }, galicia: { '03-19': N.jose, '03-25': N.jueves, '05-17': 'Día de las Letras Gallegas' },
      madrid: { '03-19': N.jose, '03-25': N.jueves, '08-16': N.agosto }, murcia: { '03-19': N.jose, '03-25': N.jueves, '06-09': 'Día de la Región de Murcia' }, navarra: { '03-19': N.jose, '03-25': N.jueves, '03-29': N.pascua },
      euskadi: { '03-25': N.jueves, '03-29': N.pascua, '10-07': 'Día del Gobierno Vasco' }, rioja: { '03-25': N.jueves, '03-29': N.pascua, '06-09': 'Día de La Rioja' },
      ceuta: { '03-25': N.jueves, '05-17': 'Fiesta del Sacrificio', '08-05': 'Nuestra Señora de África' }, melilla: { '03-10': 'Fin del Ramadán', '03-25': N.jueves, '05-17': 'Fiesta del Sacrificio' }
    },
    island: { tenerife: '02-02', palma: '08-05', grancanaria: '09-08', lanzarote: '09-15', fuerteventura: '09-17', hierro: '09-24', gomera: '10-04' }
  }
};
export const HOLIDAY_KWS = ['navidad', 'fiesta', 'casa', 'reyes magos'];   // para que vayan dentro de la app
export const REGIONS = [['andalucia', 'Andalucía'], ['aragon', 'Aragón'], ['asturias', 'Asturias'], ['canarias', 'Canarias'], ['cantabria', 'Cantabria'], ['clm', 'Castilla-La Mancha'], ['cyl', 'Castilla y León'], ['cataluna', 'Cataluña'], ['ceuta', 'Ceuta'], ['valencia', 'Comunitat Valenciana'],
  ['extremadura', 'Extremadura'], ['galicia', 'Galicia'], ['baleares', 'Illes Balears'], ['rioja', 'La Rioja'], ['madrid', 'Madrid'], ['melilla', 'Melilla'], ['murcia', 'Murcia'], ['navarra', 'Navarra'], ['euskadi', 'País Vasco']];
export const ISLANDS = [['fuerteventura', 'Fuerteventura'], ['grancanaria', 'Gran Canaria'], ['hierro', 'El Hierro'], ['gomera', 'La Gomera'], ['palma', 'La Palma'], ['lanzarote', 'Lanzarote y La Graciosa'], ['tenerife', 'Tenerife']];
export const LAST_YEAR = Math.max(...Object.keys(all).map(Number));

// Festivos desde un día en adelante, como actividades de la agenda. El identificador depende solo de la fecha: volver a
// añadirlos los actualiza, no los repite.
export function holidays(region, island = '', from = '2026-01-01') {
  const out = [];
  for (const [y, d] of Object.entries(all)) {
    const days = { ...d.es, ...(d.region[region] || {}) };
    if (region === 'canarias' && d.island[island]) days[d.island[island]] = 'Día de ' + ISLANDS.find(i => i[0] === island)[1];
    for (const [md, v] of Object.entries(days)) { const [title, emoji, kw] = Array.isArray(v) ? v : [v, '🎉', 'fiesta']; out.push({ id: 'fest-' + y + '-' + md, title, emoji, kw, date: y + '-' + md, until: '', time: '', days: [], from: '', skip: [] }); }
  }
  return out.filter(a => a.date >= from).sort((a, b) => a.date.localeCompare(b.date));
}
