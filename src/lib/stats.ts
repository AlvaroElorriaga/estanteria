import type { Goal, Item, Kind, LogEntry } from '../types';
import { genreLabel } from './sort';

export interface YearStats {
  year: number;
  count: Record<Kind, number>; // terminados ese año (libros leídos, pelis vistas, temporadas vistas)
  views: number; // visionados de pelis, con revisionados
  pages: number;
  minutes: number; // pelis + episodios (aprox.)
  avgRating: Record<Kind, number | null>;
  byMonth: Record<Kind, number[]>; // 12 meses
  ratingHist: number[]; // 20 cubos de 0,25
  topCreators: { name: string; n: number; kind: Kind }[];
  topGenres: { name: string; n: number }[];
  topWhere: { name: string; n: number }[];
  best: { item: Item; entry: LogEntry }[];
  rewatches: number;
  firstDate?: string;
  longestBook?: Item;
}

const KINDS: Kind[] = ['book', 'movie', 'series'];
const zero = () => ({ book: 0, movie: 0, series: 0 });

/** Entradas del diario de un año concreto (o todas si year = 0). */
export function entriesIn(items: Item[], year: number) {
  const out: { item: Item; entry: LogEntry }[] = [];
  for (const item of items) {
    for (const entry of item.log) {
      if (!year || entry.date?.startsWith(String(year))) out.push({ item, entry });
    }
  }
  return out;
}

function top<T extends string>(arr: T[], n = 5) {
  const m = new Map<T, number>();
  arr.forEach((x) => m.set(x, (m.get(x) ?? 0) + 1));
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, k]) => ({ name, n: k }));
}

export function yearStats(items: Item[], year: number): YearStats {
  const es = entriesIn(items, year);
  const count = zero();
  const sums = zero();
  const nums = zero();
  const byMonth = { book: Array(12).fill(0), movie: Array(12).fill(0), series: Array(12).fill(0) } as Record<Kind, number[]>;
  const ratingHist = Array(20).fill(0);
  let pages = 0, minutes = 0, views = 0, rewatches = 0;
  const creators: string[] = [];
  const creatorKind = new Map<string, Kind>();
  const genres: string[] = [];
  const where: string[] = [];
  let longestBook: Item | undefined;
  for (const { item, entry } of es) {
    const k = item.kind;
    count[k]++;
    if (k === 'movie') views++;
    if (entry.rewatch) rewatches++;
    const m = entry.date ? parseInt(entry.date.slice(5, 7), 10) - 1 : -1;
    if (m >= 0) byMonth[k][m]++;
    if (entry.rating != null) {
      sums[k] += entry.rating; nums[k]++;
      ratingHist[Math.min(19, Math.round(entry.rating * 4) - 1)]++;
    }
    if (k === 'book') {
      pages += item.pages ?? 0;
      if (item.pages && (!longestBook || item.pages > (longestBook.pages ?? 0))) longestBook = item;
    }
    if (k === 'movie') minutes += item.runtime ?? 115; // si no sabemos la duración, una media
    if (k === 'series') minutes += (item.runtime ?? 45) * 8; // ~8 episodios por temporada
    if (item.creator && !entry.rewatch) {
      for (const c of item.creator.split(',').map((s) => s.trim()).slice(0, 2)) { creators.push(c); creatorKind.set(c, k); }
    }
    item.genres?.forEach((g) => genres.push(genreLabel(g)));
    if (entry.where) where.push(entry.where);
  }
  const best = es.filter((e) => e.entry.rating != null).sort((a, b) => b.entry.rating! - a.entry.rating! || (b.entry.date ?? '').localeCompare(a.entry.date ?? '')).slice(0, 10);
  const avgRating = Object.fromEntries(KINDS.map((k) => [k, nums[k] ? Math.round((sums[k] / nums[k]) * 100) / 100 : null])) as Record<Kind, number | null>;
  return {
    year, count, views, pages, minutes, avgRating, byMonth, ratingHist, rewatches, best, longestBook,
    topCreators: top(creators).filter((c) => c.n > 1).map((c) => ({ ...c, kind: creatorKind.get(c.name)! })),
    topGenres: top(genres),
    topWhere: top(where),
    firstDate: es.map((e) => e.entry.date).filter(Boolean).sort()[0],
  };
}

export function goalProgress(goals: Goal[], items: Item[], year: number) {
  const s = yearStats(items, year);
  return goals.filter((g) => g.year === year).map((g) => {
    // las series cuentan por temporadas vistas ese año, o por series terminadas ese año
    const done = g.kind === 'series' && g.unit === 'series' ? seriesFinished(items, year) : s.count[g.kind];
    // ritmo: cuánto deberías llevar hoy
    const now = new Date();
    const dayOfYear = year === now.getFullYear() ? (now.getTime() - new Date(year, 0, 1).getTime()) / 86400000 : 365;
    const expected = Math.round((g.target * dayOfYear) / 365);
    return { goal: g, done, pct: Math.min(1, done / Math.max(1, g.target)), ahead: done - expected };
  });
}

/** Años que tienen algo en el diario, del más reciente al más antiguo. */
export function yearsWithData(items: Item[]): number[] {
  const ys = new Set<number>();
  for (const i of items) for (const l of i.log) if (l.date) ys.add(parseInt(l.date.slice(0, 4), 10));
  ys.add(new Date().getFullYear());
  return [...ys].sort((a, b) => b - a);
}

/** Racha más larga de días seguidos con algo terminado. */
export function longestStreak(items: Item[]): number {
  const days = [...new Set(items.flatMap((i) => i.log.map((l) => l.date)).filter(Boolean) as string[])].sort();
  let best = 0, cur = 0, prev = 0;
  for (const d of days) {
    const t = Date.parse(d) / 86400000;
    cur = t - prev === 1 ? cur + 1 : 1;
    prev = t;
    best = Math.max(best, cur);
  }
  return best;
}

/** Series que terminaste (estado «vista») con su último visionado en ese año. */
export function seriesFinished(items: Item[], year: number): number {
  return items.filter((i) => i.kind === 'series' && i.status === 'watched'
    && i.log.reduce((m, l) => (l.date && l.date > m ? l.date : m), '').startsWith(String(year))).length;
}
