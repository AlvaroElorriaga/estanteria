import type { Item, Kind } from '../types';
import type { YearStats } from './stats';
import { fmtRating } from './ids';
import { colorFor } from '../components/ui';

const W = 1080, H = 1350;
const KIND_WORD: Record<Kind, [string, string]> = { book: ['libros', 'LIBROS'], movie: ['películas', 'PELÍCULAS'], series: ['series', 'SERIES'] };
const ACC: Record<Kind, string> = { book: '#5BC0BE', movie: '#F2B544', series: '#A68CF2' };

function loadImg(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((res) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = src;
    setTimeout(() => res(null), 6000);
  });
}

function wrap(x: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (x.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] += '…'; }
  return lines;
}

async function canvasBase() {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  await Promise.all([document.fonts.load('700 60px "Space Grotesk"'), document.fonts.load('600 30px Inter')]).catch(() => undefined);
  x.fillStyle = '#0E0F12'; x.fillRect(0, 0, W, H);
  return { c, x };
}

async function drawCover(x: CanvasRenderingContext2D, it: Item, px: number, py: number, w: number, h: number) {
  const img = await loadImg(it.cover);
  x.save();
  x.beginPath(); x.roundRect(px, py, w, h, 14); x.clip();
  x.fillStyle = colorFor(it.title); x.fillRect(px, py, w, h);
  if (img) {
    const r = Math.max(w / img.width, h / img.height);
    x.drawImage(img, px + (w - img.width * r) / 2, py + (h - img.height * r) / 2, img.width * r, img.height * r);
  } else {
    x.fillStyle = '#fff'; x.font = '700 26px "Space Grotesk", sans-serif';
    wrap(x, it.title, w - 28, 5).forEach((l, i) => x.fillText(l, px + 14, py + h - 24 - (wrap(x, it.title, w - 28, 5).length - 1 - i) * 32));
  }
  x.restore();
}

/** «Mis 5 mejores …» con portadas. Va a 1080×1350 (Instagram). */
export async function topFiveImage(kind: Kind, year: number, top: { item: Item; rating: number }[]): Promise<Blob> {
  const { c, x } = await canvasBase();
  const acc = ACC[kind];
  x.fillStyle = '#9EA3AD'; x.font = '600 30px Inter, sans-serif';
  x.fillText(`ESTANTERÍA · ${year}`, 80, 120);
  x.fillStyle = '#ECEDEF'; x.font = '700 84px "Space Grotesk", sans-serif';
  x.fillText(`Mis ${top.length} mejores`, 80, 220);
  x.fillStyle = acc;
  x.fillText(KIND_WORD[kind][0], 80, 310);
  // 3 arriba, 2 abajo
  const cw = 280, ch = 420;
  const pos = [[80, 380], [400, 380], [720, 380], [240, 850], [560, 850]];
  for (let i = 0; i < top.length && i < 5; i++) {
    const [px, py] = pos[i];
    await drawCover(x, top[i].item, px, py, cw, ch * 0.9);
    x.fillStyle = acc; x.font = '700 34px "Space Grotesk", sans-serif';
    x.fillText(`${i + 1}  ★ ${fmtRating(top[i].rating)}`, px, py + ch * 0.9 + 46);
  }
  return new Promise((res) => c.toBlob((b) => res(b!), 'image/png'));
}

/** Resumen del año de un tipo. */
export async function yearImage(kind: Kind, s: YearStats): Promise<Blob> {
  const { c, x } = await canvasBase();
  const acc = ACC[kind];
  x.fillStyle = '#9EA3AD'; x.font = '600 30px Inter, sans-serif';
  x.fillText(`MI ${s.year} EN ${KIND_WORD[kind][1]}`, 80, 120);
  x.fillStyle = acc; x.font = '700 260px "Space Grotesk", sans-serif';
  x.fillText(String(s.count[kind]), 70, 380);
  x.fillStyle = '#ECEDEF'; x.font = '700 60px "Space Grotesk", sans-serif';
  x.fillText(kind === 'series' ? 'temporadas' : KIND_WORD[kind][0], 80, 460);
  const rows: [string, string][] = [];
  if (kind === 'book' && s.pages) rows.push([s.pages.toLocaleString('es-ES'), 'páginas']);
  if (kind !== 'book' && s.minutes) rows.push([Math.round(s.minutes / 60).toLocaleString('es-ES'), 'horas']);
  if (s.avgRating[kind] != null) rows.push([fmtRating(s.avgRating[kind]!), 'nota media']);
  if (s.topCreators[0]) rows.push([s.topCreators[0].name, kind === 'book' ? 'autor del año' : kind === 'movie' ? 'director del año' : 'creador del año']);
  if (s.topGenres[0]) rows.push([s.topGenres[0].name, 'género favorito']);
  let y = 590;
  for (const [a, b] of rows.slice(0, 4)) {
    x.fillStyle = '#ECEDEF'; x.font = '700 56px "Space Grotesk", sans-serif';
    x.fillText(wrap(x, a, W - 160, 1)[0], 80, y);
    x.fillStyle = '#9EA3AD'; x.font = '600 30px Inter, sans-serif';
    x.fillText(b, 80, y + 44);
    y += 130;
  }
  const best = s.best.filter((b, i, a) => a.findIndex((z) => z.item.id === b.item.id) === i).slice(0, 6);
  for (let i = 0; i < best.length; i++) await drawCover(x, best[i].item, 80 + i * 155, 1090, 140, 210);
  return new Promise((res) => c.toBlob((b) => res(b!), 'image/png'));
}

export async function shareOrDownload(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
