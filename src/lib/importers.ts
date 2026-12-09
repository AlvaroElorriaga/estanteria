import Papa from 'papaparse';
import { unzipSync, strFromU8 } from 'fflate';
import type { BookStatus, Item, LogEntry } from '../types';
import { norm, quarter, uid } from './ids';

type Row = Record<string, string>;

function parseCsv(text: string): Row[] {
  const r = Papa.parse<Row>(text.replace(/^﻿/, ''), { header: true, skipEmptyLines: true });
  return r.data;
}

const clean = (s?: string) => (s ?? '').trim();
/** Goodreads guarda los ISBN como ="0123456789". */
const isbnOf = (s?: string) => clean(s).replace(/^="?|"$/g, '').replace(/[^0-9X]/gi, '') || undefined;
/** Goodreads: 2023/05/14 → 2023-05-14. */
const gDate = (s?: string) => {
  const m = clean(s).match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : undefined;
};
const num = (s?: string) => {
  const n = parseFloat(clean(s));
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

export interface ImportResult {
  items: Item[];
  summary: string[];
}

/* ---------------- Goodreads ---------------- */

const DROPPED = /(abandon|dnf|did.?not.?finish|dejad|no.?terminad)/i;

export function parseGoodreads(csv: string, now = new Date().toISOString()): ImportResult {
  const rows = parseCsv(csv);
  if (!rows.length || !('Exclusive Shelf' in rows[0] || 'My Rating' in rows[0])) {
    throw new Error('Este archivo no parece la exportación de Goodreads (goodreads_library_export.csv).');
  }
  const items: Item[] = [];
  for (const r of rows) {
    const title = clean(r['Title']);
    if (!title) continue;
    const shelf = clean(r['Exclusive Shelf']).toLowerCase();
    const shelves = clean(r['Bookshelves']).split(',').map((s) => s.trim()).filter(Boolean);
    let status: BookStatus = 'want';
    if (shelf === 'read') status = 'read';
    else if (shelf === 'currently-reading') status = 'reading';
    else if (DROPPED.test(shelf) || shelves.some((s) => DROPPED.test(s))) status = 'dropped';
    const rating = num(r['My Rating']);
    const dateRead = gDate(r['Date Read']);
    const readCount = Math.max(1, parseInt(clean(r['Read Count']) || '1', 10) || 1);
    const log: LogEntry[] = [];
    if (status === 'read') {
      log.push({ id: uid(), date: dateRead, rating: rating ? quarter(rating) : undefined, note: clean(r['My Review']).replace(/<br\s*\/?>/gi, '\n') || undefined });
      // relecturas sin fecha conocida
      for (let i = 1; i < readCount; i++) log.push({ id: uid(), rewatch: true });
    }
    const notes = clean(r['Private Notes']);
    const tags = shelves.filter((s) => !['read', 'currently-reading', 'to-read'].includes(s.toLowerCase()) && !DROPPED.test(s));
    const isbn = isbnOf(r['ISBN13']) || isbnOf(r['ISBN']);
    const year = num(r['Original Publication Year']) ?? num(r['Year Published']);
    items.push({
      id: uid(),
      kind: 'book',
      title,
      creator: clean(r['Author']) || undefined,
      year: year ? Math.round(year) : undefined,
      pages: num(r['Number of Pages']),
      isbn,
      goodreadsId: clean(r['Book Id']) || undefined,
      status,
      rating: rating ? quarter(rating) : undefined,
      tags: tags.length ? tags : undefined,
      log: notes && log[0] ? [{ ...log[0], note: [log[0].note, notes].filter(Boolean).join('\n\n') }, ...log.slice(1)] : log,
      addedAt: gDate(r['Date Added']) ?? now.slice(0, 10),
      updatedAt: now,
      source: 'goodreads',
    });
  }
  const n = (s: string) => items.filter((i) => i.status === s).length;
  return {
    items,
    summary: [`${items.length} libros`, `${n('read')} leídos`, `${n('reading')} leyendo`, `${n('want')} quiero leer`, ...(n('dropped') ? [`${n('dropped')} abandonados`] : [])],
  };
}

/* ---------------- Letterboxd ---------------- */

/** Acepta el .zip de Letterboxd o sus CSV sueltos (nombre → texto). */
export function letterboxdFiles(zip: Uint8Array): Record<string, string> {
  const files = unzipSync(zip);
  const out: Record<string, string> = {};
  for (const [path, data] of Object.entries(files)) {
    const name = path.split('/').pop()!.toLowerCase();
    // los CSV de la carpeta lists/ y deleted/ no nos interesan
    if (!name.endsWith('.csv') || /(^|\/)(lists|deleted|orphaned)\//i.test(path)) continue;
    out[name] = strFromU8(data);
  }
  return out;
}

export function parseLetterboxd(files: Record<string, string>, now = new Date().toISOString()): ImportResult {
  const get = (n: string) => (files[n] ? parseCsv(files[n]) : []);
  const watched = get('watched.csv');
  const ratings = get('ratings.csv');
  const diary = get('diary.csv');
  const reviews = get('reviews.csv');
  const watchlist = get('watchlist.csv');
  if (!watched.length && !diary.length && !watchlist.length && !ratings.length) {
    throw new Error('No encuentro watched.csv ni diary.csv. Sube el .zip tal cual lo descarga Letterboxd.');
  }

  const map = new Map<string, Item>();
  const key = (r: Row) => norm(clean(r['Name'])) + '|' + clean(r['Year']);
  const ensure = (r: Row, status: 'watched' | 'want'): Item | null => {
    const title = clean(r['Name']);
    if (!title) return null;
    const k = key(r);
    let it = map.get(k);
    if (!it) {
      it = {
        id: uid(), kind: 'movie', title, year: num(r['Year']), status, log: [],
        letterboxdUri: clean(r['Letterboxd URI']) || undefined,
        addedAt: clean(r['Date']) || now.slice(0, 10), updatedAt: now, source: 'letterboxd',
      };
      map.set(k, it);
    } else if (status === 'watched') it.status = 'watched';
    return it;
  };

  for (const r of watched) ensure(r, 'watched');
  for (const r of ratings) {
    const it = ensure(r, 'watched');
    const v = num(r['Rating']);
    if (it && v) it.rating = quarter(v);
  }
  // reseñas por fecha vista + título, para unirlas con su entrada del diario
  const reviewBy = new Map<string, string>();
  for (const r of reviews) reviewBy.set(key(r) + '|' + clean(r['Watched Date']), clean(r['Review']));

  for (const r of diary) {
    const it = ensure(r, 'watched');
    if (!it) continue;
    const v = num(r['Rating']);
    const date = clean(r['Watched Date']) || clean(r['Date']) || undefined;
    const tags = clean(r['Tags']).split(',').map((t) => t.trim()).filter(Boolean);
    it.log.push({
      id: uid(), date, rating: v ? quarter(v) : undefined,
      rewatch: clean(r['Rewatch']).toLowerCase() === 'yes' || undefined,
      note: reviewBy.get(key(r) + '|' + date) || undefined,
    });
    if (tags.length) it.tags = [...new Set([...(it.tags ?? []), ...tags])];
  }
  // reseñas que no estaban en el diario
  for (const r of reviews) {
    const it = ensure(r, 'watched');
    if (!it) continue;
    const date = clean(r['Watched Date']) || undefined;
    if (!it.log.some((l) => l.date === date)) {
      const v = num(r['Rating']);
      it.log.push({ id: uid(), date, rating: v ? quarter(v) : undefined, note: clean(r['Review']) || undefined });
    }
  }
  for (const r of watchlist) {
    if (!map.has(key(r))) ensure(r, 'want');
  }
  // las vistas sin diario: una entrada sin fecha, con la nota si la hay
  for (const it of map.values()) {
    it.log.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
    if (it.status === 'watched' && !it.log.length) it.log.push({ id: uid(), rating: it.rating });
    if (it.rating == null) {
      const last = [...it.log].reverse().find((l) => l.rating != null);
      if (last) it.rating = last.rating;
    }
  }
  const items = [...map.values()];
  const seen = items.filter((i) => i.status === 'watched').length;
  const views = items.reduce((s, i) => s + i.log.length, 0);
  return {
    items,
    summary: [`${seen} películas vistas`, `${views} visionados`, `${items.length - seen} en «quiero ver»`],
  };
}

/* ---------------- Unir con lo que ya hay ---------------- */

export function matchKey(i: Pick<Item, 'kind' | 'title' | 'year' | 'creator' | 'isbn' | 'originalTitle'>): string[] {
  const keys: string[] = [];
  if (i.originalTitle && i.kind !== 'book') keys.push(i.kind[0] + ':' + norm(i.originalTitle) + '|' + (i.year ?? ''));
  if (i.kind === 'book') {
    if (i.isbn) keys.push('isbn:' + i.isbn);
    keys.push('b:' + norm(i.title) + '|' + norm((i.creator ?? '').split(' ').pop() ?? ''));
  } else {
    keys.push(i.kind[0] + ':' + norm(i.title) + '|' + (i.year ?? ''));
  }
  return keys;
}

const RANK: Record<string, number> = { want: 0, reading: 1, watching: 1, dropped: 2, read: 3, watched: 3 };

/**
 * Une lo importado con la biblioteca: lo nuevo se añade; lo que ya estaba
 * solo gana visionados/lecturas que faltaban y, si hacía falta, el estado y la nota.
 * Nunca borra ni pisa lo que hayas editado tú.
 */
export function mergeImport(existing: Item[], incoming: Item[], now = new Date().toISOString()) {
  const index = new Map<string, Item>();
  for (const e of existing) for (const k of matchKey(e)) index.set(k, e);
  const toSave: Item[] = [];
  let added = 0, updated = 0;
  for (const inc of incoming) {
    const found = matchKey(inc).map((k) => index.get(k)).find(Boolean);
    if (!found) {
      toSave.push(inc);
      for (const k of matchKey(inc)) index.set(k, inc);
      added++;
      continue;
    }
    const merged: Item = { ...found, log: [...found.log] };
    let changed = false;
    for (const l of inc.log) {
      const dup = merged.log.some((m) => (m.date ?? '') === (l.date ?? '') && (!l.date ? !!m.rewatch === !!l.rewatch : true));
      if (!dup) { merged.log.push(l); changed = true; }
    }
    if ((RANK[inc.status] ?? 0) > (RANK[merged.status] ?? 0)) { merged.status = inc.status; changed = true; }
    if (merged.rating == null && inc.rating != null) { merged.rating = inc.rating; changed = true; }
    for (const f of ['isbn', 'pages', 'year', 'creator', 'goodreadsId', 'letterboxdUri'] as const) {
      if (merged[f] == null && inc[f] != null) { (merged as unknown as Record<string, unknown>)[f] = inc[f]; changed = true; }
    }
    if (changed) {
      merged.log.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
      merged.updatedAt = now;
      toSave.push(merged);
      updated++;
    }
  }
  return { toSave, added, updated, unchanged: incoming.length - added - updated };
}
