import type { Item, Kind, Status } from '../types';
import type { Hit } from './catalog';
import { movieDetails, seriesDetails } from './catalog';
import { matchKey } from './importers';
import { uid } from './ids';

/** Busca si ya lo tienes en la estantería. */
export function findExisting(items: Item[], h: Pick<Item, 'kind' | 'title' | 'year' | 'creator' | 'isbn' | 'originalTitle'> & { tmdbId?: number }): Item | undefined {
  if (h.tmdbId) { const t = items.find((i) => i.kind === h.kind && i.tmdbId === h.tmdbId); if (t) return t; }
  const keys = new Set(matchKey(h));
  return items.find((i) => i.kind === h.kind && matchKey(i).some((k) => keys.has(k)));
}

export async function itemFromHit(h: Hit, status: Status, tmdbKey?: string, source: Item['source'] = 'manual'): Promise<Item> {
  let extra: Partial<Item> = {};
  if (tmdbKey && h.tmdbId) {
    extra = await (h.kind === 'movie' ? movieDetails(tmdbKey, h.tmdbId) : seriesDetails(tmdbKey, h.tmdbId)).catch(() => ({}));
  }
  const now = new Date().toISOString();
  return {
    id: uid(), kind: h.kind, title: h.title, originalTitle: h.originalTitle, year: h.year, creator: h.creator, cover: h.cover,
    pages: h.pages, isbn: h.isbn, tmdbId: h.tmdbId, genres: h.genres, runtime: h.runtime, seasons: h.seasons, ...extra,
    status, log: [], addedAt: now.slice(0, 10), updatedAt: now, source,
    ...(status === 'watching' && h.kind === 'series' ? { curSeason: 1 } : {}),
  };
}

export const STATUS_CHOICES: Record<Kind, { s: Status; label: string }[]> = {
  book: [{ s: 'read', label: 'Ya lo he leído' }, { s: 'reading', label: 'Lo estoy leyendo' }, { s: 'want', label: 'Quiero leerlo' }],
  movie: [{ s: 'watched', label: 'Ya la he visto' }, { s: 'want', label: 'Quiero verla' }],
  series: [{ s: 'watched', label: 'Ya la he visto' }, { s: 'watching', label: 'La estoy viendo' }, { s: 'want', label: 'Quiero verla' }],
};
