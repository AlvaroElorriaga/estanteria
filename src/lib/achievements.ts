import type { CustomAchievement, Item, Kind } from '../types';
import { isDone } from '../types';
import { longestStreak, yearStats } from './stats';

export interface AchievementState {
  id: string;
  title: string;
  desc: string;
  done: boolean;
  progress: number; // 0..1
  hidden: boolean;
  custom?: boolean;
}

interface Def { id: string; title: string; desc: string; value: (c: Ctx) => number; target: number }
interface Ctx { items: Item[]; done: Record<Kind, number>; views: number; pages: number; rewatches: number; streak: number; yearMax: Record<Kind, number>; fives: number; quarters: number; tagged: number }

const DEFS: Def[] = [
  { id: 'b1', title: 'Primera página', desc: 'Tu primer libro leído', value: (c) => c.done.book, target: 1 },
  { id: 'b50', title: 'Lector', desc: '50 libros leídos', value: (c) => c.done.book, target: 50 },
  { id: 'b100', title: 'Biblioteca', desc: '100 libros leídos', value: (c) => c.done.book, target: 100 },
  { id: 'b500', title: 'Biblioteca de Alejandría', desc: '500 libros leídos', value: (c) => c.done.book, target: 500 },
  { id: 'p10k', title: '10.000 páginas', desc: 'Suma de páginas leídas', value: (c) => c.pages, target: 10000 },
  { id: 'p50k', title: '50.000 páginas', desc: 'Suma de páginas leídas', value: (c) => c.pages, target: 50000 },
  { id: 'm100', title: 'Cinéfilo', desc: '100 películas vistas', value: (c) => c.done.movie, target: 100 },
  { id: 'm500', title: 'Filmoteca', desc: '500 películas vistas', value: (c) => c.done.movie, target: 500 },
  { id: 'm1000', title: 'Mil y una noches', desc: '1.000 películas vistas', value: (c) => c.done.movie, target: 1000 },
  { id: 's10', title: 'Maratón', desc: '10 series terminadas', value: (c) => c.done.series, target: 10 },
  { id: 's50', title: 'Sofá de oro', desc: '50 series terminadas', value: (c) => c.done.series, target: 50 },
  { id: 'y52', title: 'Una por semana', desc: '52 películas en un año', value: (c) => c.yearMax.movie, target: 52 },
  { id: 'y365', title: 'Una al día', desc: '365 películas en un año', value: (c) => c.yearMax.movie, target: 365 },
  { id: 'y24', title: 'Dos al mes', desc: '24 libros en un año', value: (c) => c.yearMax.book, target: 24 },
  { id: 'rw10', title: 'Otra vez', desc: '10 relecturas o revisionados', value: (c) => c.rewatches, target: 10 },
  { id: 'st7', title: 'Racha de 7', desc: '7 días seguidos terminando algo', value: (c) => c.streak, target: 7 },
  { id: 'five', title: 'Obras maestras', desc: '25 cosas con 5 estrellas', value: (c) => c.fives, target: 25 },
  { id: 'qtr', title: 'Fino', desc: '50 valoraciones con cuartos', value: (c) => c.quarters, target: 50 },
  { id: 'all3', title: 'Trío', desc: 'Libro, peli y serie el mismo mes', value: (c) => (trioMonth(c.items) ? 1 : 0), target: 1 },
];

function trioMonth(items: Item[]): boolean {
  const m = new Map<string, Set<Kind>>();
  for (const i of items) for (const l of i.log) if (l.date) {
    const k = l.date.slice(0, 7);
    if (!m.has(k)) m.set(k, new Set());
    m.get(k)!.add(i.kind);
  }
  return [...m.values()].some((s) => s.size === 3);
}

export function evaluateAchievements(items: Item[], hidden: string[], custom: CustomAchievement[]): AchievementState[] {
  const done = { book: 0, movie: 0, series: 0 } as Record<Kind, number>;
  let views = 0, pages = 0, rewatches = 0, fives = 0, quarters = 0;
  for (const i of items) {
    if (isDone(i)) done[i.kind]++;
    if (i.kind === 'movie') views += i.log.length;
    if (i.kind === 'book') pages += (i.pages ?? 0) * i.log.length;
    rewatches += i.log.filter((l) => l.rewatch).length;
    if (i.rating === 5) fives++;
    if (i.rating != null && i.rating % 0.5 !== 0) quarters++;
  }
  const years = new Set(items.flatMap((i) => i.log.map((l) => l.date?.slice(0, 4))).filter(Boolean) as string[]);
  const yearMax = { book: 0, movie: 0, series: 0 } as Record<Kind, number>;
  for (const y of years) {
    const s = yearStats(items, parseInt(y, 10));
    for (const k of ['book', 'movie', 'series'] as Kind[]) yearMax[k] = Math.max(yearMax[k], s.count[k]);
  }
  const ctx: Ctx = { items, done, views, pages, rewatches, streak: longestStreak(items), yearMax, fives, quarters, tagged: 0 };
  const base = DEFS.map((d) => {
    const v = d.value(ctx);
    return { id: d.id, title: d.title, desc: d.desc, done: v >= d.target, progress: Math.min(1, v / d.target), hidden: hidden.includes(d.id) };
  });
  const own = custom.map((c) => {
    const v = items.reduce((s, i) => {
      if (c.kind !== 'any' && i.kind !== c.kind) return s;
      if (c.tag && !i.tags?.includes(c.tag)) return s;
      return s + i.log.filter((l) => !c.year || l.date?.startsWith(String(c.year))).length;
    }, 0);
    const what = c.kind === 'any' ? 'cosas' : c.kind === 'book' ? 'libros' : c.kind === 'movie' ? 'películas' : 'temporadas';
    return {
      id: c.id, title: c.title, custom: true, hidden: false,
      desc: `${c.count} ${what}${c.tag ? ` con «${c.tag}»` : ''}${c.year ? ` en ${c.year}` : ''}`,
      done: v >= c.count, progress: Math.min(1, v / c.count),
    };
  });
  return [...own, ...base];
}
