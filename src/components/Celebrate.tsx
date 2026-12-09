import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store/Store';
import { countryBounds } from '../data/geo';
import { fmtPct } from '../lib/stats';
import { Icon } from './Icon';

/** Animación al marcar países: sus puntos se encienden uno a uno y el % sube. */
export function Celebrate() {
  const { celebration: c, closeCelebration, geo } = useStore();
  const cv = useRef<HTMLCanvasElement>(null);
  const [pct, setPct] = useState(0);

  useEffect(() => {
    if (!c || !geo) return;
    if (!cv.current) { setPct(c.toPct); return; }
    const canvas = cv.current, ctx = canvas.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    const acc = css('--accent'), land = css('--land');
    const set = new Set(c.codes);
    // encuadre: todos los países nuevos (o el mundo si son muchos o lejanos)
    let x0 = -180, x1 = 180, y0 = -58, y1 = 84;
    if (c.codes.length && c.codes.length <= 6) {
      const bs = c.codes.map((k) => countryBounds(geo, k)).filter(Boolean) as number[][];
      if (bs.length) {
        x0 = Math.min(...bs.map((b) => b[0])); x1 = Math.max(...bs.map((b) => b[1]));
        y0 = Math.min(...bs.map((b) => b[2])); y1 = Math.max(...bs.map((b) => b[3]));
        const padX = Math.max(8, (x1 - x0) * 0.6), padY = Math.max(5, (y1 - y0) * 0.6);
        x0 -= padX; x1 += padX; y0 -= padY; y1 += padY;
      }
    }
    const k = Math.min(w / (x1 - x0), h / (y1 - y0));
    const ox = (w - (x1 - x0) * k) / 2, oy = (h - (y1 - y0) * k) / 2;
    const P = (lon: number, lat: number) => [ox + (lon - x0) * k, oy + (y1 - lat) * k];
    const dots = geo.dots.filter(([lon, lat]) => lon >= x0 - 1 && lon <= x1 + 1 && lat >= y0 - 1 && lat <= y1 + 1);
    const mine = dots.filter((d) => set.has(d[2]));
    const cx = mine.reduce((s, d) => s + d[0], 0) / (mine.length || 1), cy = mine.reduce((s, d) => s + d[1], 0) / (mine.length || 1);
    const order = new Map(mine.map((d) => [d, Math.hypot(d[0] - cx, d[1] - cy)]));
    const maxD = Math.max(1, ...order.values());
    const r = Math.max(1, k * 0.38);
    const t0 = performance.now(), dur = 1600;
    let raf = 0;
    const frame = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        const [x, y] = P(d[0], d[1]);
        const o = order.get(d);
        let s = 0;
        if (o !== undefined) s = Math.max(0, Math.min(1, (p * 1.3 - (o / maxD) * 0.8) * 3));
        ctx.beginPath();
        ctx.arc(x, y, r * (1 + 0.6 * s * (1 - s) * 4 * 0.25), 0, Math.PI * 2);
        if (s > 0) { ctx.fillStyle = acc; ctx.globalAlpha = 0.35 + 0.65 * s; ctx.shadowColor = acc; ctx.shadowBlur = 12 * s; }
        else { ctx.fillStyle = land; ctx.globalAlpha = 1; ctx.shadowBlur = 0; }
        ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      setPct(c.fromPct + (c.toPct - c.fromPct) * Math.min(1, p * 1.15));
      if (p < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    navigator.vibrate?.(30);
    return () => cancelAnimationFrame(raf);
  }, [c, geo]);

  if (!c || !geo) return null;
  const names = c.codes.map((k) => geo.byCode.get(k)?.name).filter(Boolean);
  const title = names.length === 0 ? '¡Logro conseguido!' : names.length <= 2 ? names.join(' y ') : `${names.length} lugares nuevos`;
  return (
    <div className="celebrate" role="dialog" aria-label="Nuevo lugar visitado">
      {names.length > 0 && <span className="small muted" style={{ fontWeight: 700, letterSpacing: '.1em' }}>{names.length === 1 ? 'NUEVO PAÍS EN TU MAPA' : 'NUEVOS EN TU MAPA'}</span>}
      <h1>{title}</h1>
      {names.length > 0 && <canvas ref={cv} />}
      <div className="big-pct">{fmtPct(pct)}</div>
      <span className="muted">del mundo · {c.toCount} de 195 países</span>
      {c.unlocked.length > 0 && (
        <div className="stack" style={{ alignItems: 'center' }}>
          {c.unlocked.map((u) => (
            <span key={u} className="chip on"><Icon name="trophy" size={16} /> {u}</span>
          ))}
        </div>
      )}
      <button className="btn primary" style={{ minWidth: 200 }} onClick={closeCelebration}>¡Genial!</button>
    </div>
  );
}
