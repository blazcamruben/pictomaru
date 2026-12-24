// Frases que el modelo copia de los ejemplos que se le dan (un churro de piscina en la visita al dentista). «leaks»: palabras
// de cada ejemplo y con qué temas sí tienen sentido. Si al quitarlas no quedara casi nada, se deja el texto como está.
export function dropLeaks(list, topic, leaks = []) {
  const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), t = plain(topic), words = leaks.filter(l => !l.unless.test(t)).flatMap(l => l.words).filter(w => !t.includes(w));
  const out = list.filter(l => !words.some(w => new RegExp('(^|[^a-zñ])' + w).test(plain(l))));
  return out.length >= 2 ? out : list;
}
