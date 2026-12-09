import type { Item } from '../types';

export const lastDate = (i: Item) => i.log.reduce((m, l) => (l.date && l.date > m ? l.date : m), '') || i.addedAt?.slice(0, 10) || '';

export type SortKey = 'recent' | 'best' | 'worst' | 'title' | 'year' | 'added' | 'views';
export const SORTS: { k: SortKey; label: string }[] = [
  { k: 'recent', label: 'Más recientes' },
  { k: 'best', label: 'Mejor valorados' },
  { k: 'worst', label: 'Peor valorados' },
  { k: 'title', label: 'Título' },
  { k: 'year', label: 'Año de estreno' },
  { k: 'views', label: 'Más vistos o leídos' },
  { k: 'added', label: 'Añadidos hace poco' },
];

export function sortItems(items: Item[], k: SortKey): Item[] {
  const a = [...items];
  const byTitle = (x: Item, y: Item) => x.title.localeCompare(y.title, 'es');
  switch (k) {
    case 'recent': return a.sort((x, y) => lastDate(y).localeCompare(lastDate(x)) || byTitle(x, y));
    case 'best': return a.filter((i) => i.rating != null).sort((x, y) => y.rating! - x.rating! || lastDate(y).localeCompare(lastDate(x)));
    case 'worst': return a.filter((i) => i.rating != null).sort((x, y) => x.rating! - y.rating! || lastDate(y).localeCompare(lastDate(x)));
    case 'title': return a.sort(byTitle);
    case 'year': return a.sort((x, y) => (y.year ?? 0) - (x.year ?? 0) || byTitle(x, y));
    case 'views': return a.sort((x, y) => y.log.length - x.log.length || byTitle(x, y));
    case 'added': return a.sort((x, y) => (y.addedAt ?? '').localeCompare(x.addedAt ?? ''));
  }
}

/** Traducción de las categorías en inglés de Google Books. */
const GENRE_ES: Record<string, string> = {
  fiction: 'Ficción', 'juvenile fiction': 'Juvenil', 'young adult fiction': 'Juvenil', history: 'Historia', biography: 'Biografía',
  'biography & autobiography': 'Biografía', science: 'Ciencia', philosophy: 'Filosofía', poetry: 'Poesía', 'literary criticism': 'Ensayo',
  'social science': 'Sociedad', 'political science': 'Política', psychology: 'Psicología', 'business & economics': 'Economía',
  'self-help': 'Autoayuda', religion: 'Religión', art: 'Arte', 'comics & graphic novels': 'Cómic', travel: 'Viajes', cooking: 'Cocina',
  'true crime': 'Crimen real', 'sports & recreation': 'Deporte', drama: 'Teatro', 'literary collections': 'Antologías', humor: 'Humor',
  'health & fitness': 'Salud', 'family & relationships': 'Familia', nature: 'Naturaleza', music: 'Música', mathematics: 'Matemáticas',
  computers: 'Informática', technology: 'Tecnología', education: 'Educación', 'language arts & disciplines': 'Lengua', 'performing arts': 'Artes escénicas',
};
export function genreLabel(g: string): string {
  const k = g.toLowerCase().split('/')[0].trim();
  const t = GENRE_ES[k] ?? g.split('/')[0].trim().replace(/[-_]+/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}
/** Género principal para colocar en la estantería. */
export const mainGenre = (i: Item) => (i.genres?.[0] ? genreLabel(i.genres[0]) : 'Sin género');
