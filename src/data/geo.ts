import type { CityRow, Country, UnescoSite } from '../types';
import { WONDERS } from './wonders';

export interface GeoData {
  countries: Country[];
  byCode: Map<string, Country>;
  shapes: Record<string, number[][][]>;
  bbox: Map<string, [number, number, number, number][]>;
  dots: [number, number, string][];
  cities: CityRow[];
  sites: UnescoSite[];
}

let cache: Promise<GeoData> | null = null;
const base = import.meta.env.BASE_URL + 'data/';

async function get<T>(name: string): Promise<T> {
  const r = await fetch(base + name);
  if (!r.ok) throw new Error('No se pudo cargar ' + name);
  return r.json() as Promise<T>;
}

export function loadGeo(): Promise<GeoData> {
  if (!cache) {
    cache = (async () => {
      const [countries, shapes, dots, cities, unesco] = await Promise.all([
        get<Country[]>('countries.json'),
        get<Record<string, number[][][]>>('shapes.json'),
        get<[number, number, string][]>('dots.json'),
        get<CityRow[]>('cities.json'),
        get<UnescoSite[]>('unesco.json'),
      ]);
      const bbox = new Map<string, [number, number, number, number][]>();
      for (const [code, rings] of Object.entries(shapes)) {
        bbox.set(
          code,
          rings.map((r) => {
            let x0 = 999, x1 = -999, y0 = 999, y1 = -999;
            for (const [x, y] of r) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
            return [x0, x1, y0, y1];
          }),
        );
      }
      return {
        countries,
        byCode: new Map(countries.map((c) => [c.code, c])),
        shapes,
        bbox,
        dots: dots.filter((d) => d[1] > -58),
        cities,
        sites: [...WONDERS, ...unesco],
      };
    })();
  }
  return cache;
}

function inRing(r: number[][], x: number, y: number) {
  let ins = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i];
    const [xj, yj] = r[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}

export function countryAt(g: GeoData, lon: number, lat: number): string | null {
  for (const [code, boxes] of g.bbox) {
    const rings = g.shapes[code];
    for (let i = 0; i < boxes.length; i++) {
      const [x0, x1, y0, y1] = boxes[i];
      if (lon >= x0 && lon <= x1 && lat >= y0 && lat <= y1 && inRing(rings[i], lon, lat)) return code;
    }
  }
  return null;
}

export function countryBounds(g: GeoData, code: string): [number, number, number, number] | null {
  const boxes = g.bbox.get(code);
  if (!boxes?.length) {
    const c = g.byCode.get(code);
    return c ? [c.lon - 2, c.lon + 2, c.lat - 2, c.lat + 2] : null;
  }
  // nos quedamos con el polígono más grande para no encuadrar islas lejanas (Francia, EE. UU.)
  const areas = boxes.map(([a, b, c, d]) => (b - a) * (d - c));
  const main = boxes[areas.indexOf(Math.max(...areas))];
  let [x0, x1, y0, y1] = main;
  for (const [a, b, c, d] of boxes) {
    const cx = (a + b) / 2, cy = (c + d) / 2;
    if (Math.abs(cx - (main[0] + main[1]) / 2) < 15 && Math.abs(cy - (main[2] + main[3]) / 2) < 12) {
      x0 = Math.min(x0, a); x1 = Math.max(x1, b); y0 = Math.min(y0, c); y1 = Math.max(y1, d);
    }
  }
  return [x0, x1, y0, y1];
}

/** Nombres populares que no son el nombre oficial del país. */
const ALIASES: Record<string, string[]> = {
  GBR: ['Inglaterra', 'Escocia', 'Gales', 'Irlanda del Norte', 'Gran Bretaña', 'UK'],
  NLD: ['Holanda'], USA: ['EEUU', 'EE. UU.', 'América'], CZE: ['República Checa'],
  ARE: ['Dubái', 'Emiratos'], MMR: ['Birmania'], CIV: ['Costa de Marfil'], SWZ: ['Suazilandia'],
  MKD: ['Macedonia'], TUR: ['Turquía'], KOR: ['Corea'], PRK: ['Corea del Norte'], VAT: ['Vaticano'],
};

/** ¿Coincide la búsqueda con el país o con uno de sus nombres populares? */
export const countryMatches = (code: string, name: string, q: string) => {
  const n = norm(q);
  return !n || norm(name).includes(n) || (ALIASES[code] ?? []).some((a) => norm(a).includes(n));
};

export const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function km(aLat: number, aLon: number, bLat: number, bLon: number) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (bLat - aLat) * r, dLon = (bLon - aLon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export interface PlaceHit {
  kind: 'city' | 'country' | 'region';
  name: string;
  code: string;
  lat: number;
  lon: number;
  sub: string;
}

export function searchPlaces(g: GeoData, q: string, limit = 12): PlaceHit[] {
  const n = norm(q);
  if (n.length < 2) return [];
  const out: PlaceHit[] = [];
  for (const c of g.countries) {
    if (norm(c.name).startsWith(n) || (ALIASES[c.code] ?? []).some((a) => norm(a).startsWith(n))) out.push({ kind: 'country', name: c.name, code: c.code, lat: c.lat, lon: c.lon, sub: 'País · ' + c.cont });
  }
  const starts: PlaceHit[] = [], contains: PlaceHit[] = [];
  for (const r of g.cities) {
    const a = norm(r[0]);
    const b = r[5] ? norm(r[5]) : '';
    const hit = a.startsWith(n) || b.startsWith(n) ? starts : a.includes(n) ? contains : null;
    if (!hit) continue;
    const country = g.byCode.get(r[1])?.name ?? r[1];
    hit.push({ kind: r[4] < 0 ? 'region' : 'city', name: r[0], code: r[1], lat: r[2], lon: r[3], sub: r[4] < 0 ? `${r[6] ?? 'Región'} · ${country}` : country });
    if (starts.length >= limit) break;
  }
  return [...out.slice(0, 3), ...starts, ...contains].slice(0, limit);
}

/** País más cercano a un punto (para islas pequeñas o la costa, donde el toque cae en el mar). */
export function nearestCountry(g: GeoData, lat: number, lon: number): string | undefined {
  const r = nearestCity(g, lat, lon);
  return r && r.km < 300 ? r.row[1] : undefined;
}

export function nearestCity(g: GeoData, lat: number, lon: number) {
  let best: CityRow | null = null, bd = Infinity;
  const cos = Math.cos((lat * Math.PI) / 180);
  for (const r of g.cities) {
    if (r[4] < 0) continue; // islas y regiones no son ciudades
    const d = (r[2] - lat) ** 2 + ((r[3] - lon) * cos) ** 2;
    if (d < bd) { bd = d; best = r; }
  }
  return best ? { row: best, km: km(lat, lon, best[2], best[3]) } : null;
}

export function searchSites(g: GeoData, q: string, limit = 20) {
  const n = norm(q);
  if (n.length < 2) return [];
  return g.sites
    .filter((s) => norm(s.name).includes(n) || norm(s.en).includes(n) || norm(g.byCode.get(s.code)?.name ?? '').startsWith(n))
    .slice(0, limit);
}
