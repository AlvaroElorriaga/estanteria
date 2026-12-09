import type { Item, Kind } from '../types';

/** Resultado de búsqueda en el catálogo (antes de guardarlo). */
export interface Hit {
  kind: Kind;
  title: string;
  originalTitle?: string;
  year?: number;
  creator?: string;
  cover?: string;
  pages?: number;
  isbn?: string;
  tmdbId?: number;
  seasons?: number;
  runtime?: number;
  genres?: string[];
  overview?: string;
}

const TMDB = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/w342';

async function tmdb<T>(key: string, path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const u = new URL(TMDB + path);
  u.searchParams.set('language', 'es-ES');
  for (const [k, v] of Object.entries(params)) if (v != null && v !== '') u.searchParams.set(k, String(v));
  const bearer = key.length > 40; // token de lectura (v4) o clave corta (v3)
  if (!bearer) u.searchParams.set('api_key', key);
  const r = await fetch(u, bearer ? { headers: { Authorization: 'Bearer ' + key } } : undefined);
  if (r.status === 401) throw new Error('La clave de TMDB no es válida. Revísala en Ajustes.');
  if (r.status === 429) { await new Promise((res) => setTimeout(res, 1500)); return tmdb(key, path, params); }
  if (!r.ok) throw new Error('TMDB respondió ' + r.status);
  return r.json();
}

interface TmdbMovie { id: number; title: string; original_title: string; release_date?: string; poster_path?: string | null; overview?: string }
interface TmdbTv { id: number; name: string; original_name: string; first_air_date?: string; poster_path?: string | null; overview?: string }
const yearOf = (d?: string) => (d ? parseInt(d.slice(0, 4), 10) || undefined : undefined);

export async function searchMovies(key: string, q: string, year?: number): Promise<Hit[]> {
  const r = await tmdb<{ results: TmdbMovie[] }>(key, '/search/movie', { query: q, year });
  return r.results.slice(0, 15).map((m) => ({
    kind: 'movie', title: m.title, originalTitle: m.original_title !== m.title ? m.original_title : undefined,
    year: yearOf(m.release_date), cover: m.poster_path ? IMG + m.poster_path : undefined, tmdbId: m.id, overview: m.overview,
  }));
}

export async function searchSeries(key: string, q: string): Promise<Hit[]> {
  const r = await tmdb<{ results: TmdbTv[] }>(key, '/search/tv', { query: q });
  return r.results.slice(0, 15).map((m) => ({
    kind: 'series', title: m.name, originalTitle: m.original_name !== m.name ? m.original_name : undefined,
    year: yearOf(m.first_air_date), cover: m.poster_path ? IMG + m.poster_path : undefined, tmdbId: m.id, overview: m.overview,
  }));
}

/** Detalles que no vienen en la búsqueda: director, duración, géneros, temporadas. */
export async function movieDetails(key: string, id: number): Promise<Partial<Item>> {
  const m = await tmdb<{ runtime?: number; genres: { name: string }[]; credits?: { crew: { job: string; name: string }[] } }>(
    key, `/movie/${id}`, { append_to_response: 'credits' });
  const dir = m.credits?.crew.filter((c) => c.job === 'Director').map((c) => c.name).join(', ');
  return { runtime: m.runtime || undefined, genres: m.genres.map((g) => g.name), creator: dir || undefined };
}

export async function seriesDetails(key: string, id: number): Promise<Partial<Item>> {
  const t = await tmdb<{ number_of_seasons?: number; episode_run_time?: number[]; genres: { name: string }[]; created_by?: { name: string }[]; networks?: { name: string }[] }>(key, `/tv/${id}`);
  return {
    seasons: t.number_of_seasons, runtime: t.episode_run_time?.[0], genres: t.genres.map((g) => g.name),
    creator: t.created_by?.map((c) => c.name).join(', ') || t.networks?.[0]?.name || undefined,
  };
}

/** Busca la peli importada (título + año) para ponerle póster, director y duración. */
export async function enrichMovie(key: string, it: Item): Promise<Partial<Item>> {
  let hits = await searchMovies(key, it.title, it.year);
  if (!hits.length && it.year) hits = (await searchMovies(key, it.title)).filter((h) => !h.year || Math.abs(h.year - it.year!) <= 1);
  const h = hits[0];
  if (!h) return { coverMissing: true };
  const d = await movieDetails(key, h.tmdbId!).catch(() => ({}));
  return { tmdbId: h.tmdbId, cover: h.cover, coverMissing: !h.cover || undefined, originalTitle: h.originalTitle, ...d,
    // mantenemos el título como lo tenías; guardamos el español si es distinto
    ...(h.title !== it.title ? { originalTitle: it.title, title: h.title } : {}) };
}

/* ---------------- Libros ---------------- */

interface GVol { volumeInfo: { title: string; subtitle?: string; authors?: string[]; publishedDate?: string; pageCount?: number; imageLinks?: { thumbnail?: string; smallThumbnail?: string }; industryIdentifiers?: { type: string; identifier: string }[]; categories?: string[] } }

const gCover = (v: GVol['volumeInfo']) => (v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail)?.replace('http://', 'https://').replace('&edge=curl', '');

function gToHit(g: GVol): Hit {
  const v = g.volumeInfo;
  const isbn = v.industryIdentifiers?.find((i) => i.type === 'ISBN_13')?.identifier ?? v.industryIdentifiers?.find((i) => i.type === 'ISBN_10')?.identifier;
  return {
    kind: 'book', title: v.title + (v.subtitle && v.title.length < 25 ? ': ' + v.subtitle : ''), creator: v.authors?.join(', '),
    year: yearOf(v.publishedDate), pages: v.pageCount || undefined, isbn, genres: v.categories,
    cover: gCover(v) ?? (isbn ? olCover(isbn) : undefined),
  };
}

export const olCover = (isbn: string) => `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`;

async function googleBooks(q: string): Promise<Hit[]> {
  const r = await fetch('https://www.googleapis.com/books/v1/volumes?maxResults=20&printType=books&q=' + encodeURIComponent(q));
  if (!r.ok) throw new Error('Google Books ' + r.status);
  const j = (await r.json()) as { items?: GVol[] };
  return (j.items ?? []).map(gToHit);
}

type OLDoc = { title: string; author_name?: string[]; first_publish_year?: number; number_of_pages_median?: number; isbn?: string[]; cover_i?: number; subject?: string[] };
async function openLibrary(params: Record<string, string>): Promise<Hit[]> {
  const u = new URL('https://openlibrary.org/search.json');
  u.searchParams.set('limit', '12');
  u.searchParams.set('fields', 'title,author_name,first_publish_year,number_of_pages_median,isbn,cover_i');
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const o = await fetch(u);
  if (!o.ok) return [];
  const oj = (await o.json()) as { docs: OLDoc[] };
  return oj.docs.map((d) => ({
    kind: 'book' as const, title: d.title, creator: d.author_name?.join(', '), year: d.first_publish_year,
    pages: d.number_of_pages_median, isbn: d.isbn?.find((i) => i.length === 13) ?? d.isbn?.[0],
    cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : undefined,
  }));
}

export async function searchBooks(q: string): Promise<Hit[]> {
  try {
    const g = await googleBooks(q);
    if (g.length) return g;
  } catch { /* límite de Google: probamos Open Library */ }
  return openLibrary({ q: q.replace(/\b(isbn|intitle|inauthor):/g, ' ') }).catch(() => []);
}

/** Comprueba que una portada carga de verdad (y no es un hueco de 1 px). */
export function probeImage(src: string, timeout = 8000): Promise<boolean> {
  return new Promise((res) => {
    const i = new Image();
    const t = setTimeout(() => res(false), timeout);
    i.onload = () => { clearTimeout(t); res(i.naturalWidth > 20 && i.naturalHeight > 20); };
    i.onerror = () => { clearTimeout(t); res(false); };
    i.src = src;
  });
}

const surname = (a?: string) => (a ?? '').split(',')[0].trim().split(' ').pop() ?? '';

/** Todas las portadas posibles de un libro, de la más fiable a la menos. */
export async function bookCoverCandidates(it: Pick<Item, 'title' | 'creator' | 'isbn'>): Promise<{ hits: Hit[]; urls: string[] }> {
  const hits: Hit[] = [];
  const add = (h: Hit[]) => hits.push(...h);
  const cleanTitle = it.title.replace(/\s*[(:].*$/, '').trim(); // «Dune (Dune, #1)» → «Dune»
  if (it.isbn) add(await googleBooks('isbn:' + it.isbn).catch(() => []));
  add(await googleBooks(`intitle:${cleanTitle}${it.creator ? ' inauthor:' + surname(it.creator) : ''}`).catch(() => []));
  add(await openLibrary({ title: cleanTitle, ...(it.creator ? { author: surname(it.creator) } : {}) }).catch(() => []));
  const urls = [...hits.map((h) => h.cover).filter(Boolean) as string[]];
  if (it.isbn) urls.push(olCover(it.isbn));
  return { hits, urls: [...new Set(urls)] };
}

/** Para el escáner: un ISBN → el libro. */
export async function bookByIsbn(isbn: string): Promise<Hit | null> {
  const hits = await searchBooks('isbn:' + isbn).catch(() => []);
  if (hits[0]) return { ...hits[0], isbn: hits[0].isbn ?? isbn };
  const r = await fetch(`https://openlibrary.org/isbn/${isbn}.json`);
  if (!r.ok) return null;
  const j = (await r.json()) as { title: string; number_of_pages?: number; publish_date?: string };
  return { kind: 'book', title: j.title, pages: j.number_of_pages, year: yearOf(j.publish_date?.match(/\d{4}/)?.[0]), isbn, cover: olCover(isbn) };
}

/** Portada (comprobada) y datos para un libro importado de Goodreads. */
export async function enrichBook(it: Item): Promise<Partial<Item>> {
  if (it.cover && (await probeImage(it.cover))) return { coverMissing: undefined };
  const { hits, urls } = await bookCoverCandidates(it);
  let cover: string | undefined;
  for (const u of urls.slice(0, 6)) if (await probeImage(u)) { cover = u; break; }
  const h = hits[0];
  return { cover, coverMissing: !cover || undefined, pages: it.pages ?? h?.pages, genres: it.genres ?? hits.find((x) => x.genres?.length)?.genres };
}
