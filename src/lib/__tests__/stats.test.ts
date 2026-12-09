import { describe, expect, it } from 'vitest';
import { yearStats, longestStreak } from '../stats';
import { evaluateAchievements } from '../achievements';
import type { Item } from '../../types';

const mk = (p: Partial<Item>): Item => ({ id: Math.random().toString(), kind: 'movie', title: 'x', status: 'watched', log: [], addedAt: '', updatedAt: '', ...p });

describe('estadísticas', () => {
  const items = [
    mk({ kind: 'book', status: 'read', pages: 300, creator: 'A', log: [{ id: '1', date: '2026-01-03', rating: 4.25 }] }),
    mk({ runtime: 120, creator: 'D', log: [{ id: '2', date: '2026-01-04', rating: 5 }, { id: '3', date: '2026-02-01', rating: 4.75, rewatch: true }] }),
    mk({ kind: 'series', status: 'watched', runtime: 50, log: [{ id: '4', date: '2026-01-05', season: 1, rating: 3.5 }] }),
    mk({ log: [{ id: '5', date: '2025-05-05', rating: 2 }] }),
  ];
  it('cuenta por año', () => {
    const s = yearStats(items, 2026);
    expect(s.count).toEqual({ book: 1, movie: 2, series: 1 });
    expect(s.pages).toBe(300);
    expect(s.minutes).toBe(240 + 400);
    expect(s.avgRating.movie).toBe(4.88);
    expect(s.byMonth.movie[0]).toBe(1);
    expect(s.ratingHist[16]).toBe(1); // 4,25
    expect(s.rewatches).toBe(1);
  });
  it('racha y logros', () => {
    expect(longestStreak(items)).toBe(3);
    const a = evaluateAchievements(items, [], [{ id: 'c', title: 'Mío', kind: 'movie', count: 2, year: 2026 }]);
    expect(a.find((x) => x.id === 'b1')!.done).toBe(true);
    expect(a.find((x) => x.id === 'all3')!.done).toBe(true);
    expect(a.find((x) => x.id === 'c')!.done).toBe(true);
  });
});
