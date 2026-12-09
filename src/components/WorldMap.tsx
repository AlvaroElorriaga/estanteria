import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { select } from 'd3-selection';
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { countryAt, countryBounds, type GeoData } from '../data/geo';
import { Icon } from './Icon';

export type PinKind = 'city' | 'sight' | 'sightWish' | 'home';
export interface Pin { id: string; lat: number; lon: number; kind: PinKind; label: string }
export type Status = 'visited' | 'layover' | 'wish';

export interface MapHandle { flyTo(code: string): void; flyToPoint(lat: number, lon: number, k?: number): void; reset(): void }

interface Props {
  geo: GeoData;
  status: (code: string) => Status | null;
  pins?: Pin[];
  selected?: string | null;
  height: number | string;
  onCountry?: (code: string | null, at: { x: number; y: number }) => void;
  onPin?: (pin: Pin, at: { x: number; y: number }) => void;
  onPick?: (lat: number, lon: number) => void;
  pickPoint?: { lat: number; lon: number } | null;
  layersUI?: boolean;
  /** Punto en el que centrar el mapa al abrirlo (por defecto, el mundo entero). */
  center?: { lat: number; lon: number };
  /** Versión del dibujo: cámbiala para forzar un repintado. */
  version?: unknown;
}

const LAT0 = 84, LATS = 142;
const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

export const WorldMap = forwardRef<MapHandle, Props>(function WorldMap(
  { geo, status, pins = [], selected, height, onCountry, onPin, onPick, pickPoint, layersUI = true, version, center }, ref,
) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tRef = useRef<ZoomTransform>(zoomIdentity);
  const zRef = useRef<ZoomBehavior<HTMLCanvasElement, unknown>>(null);
  const size = useRef({ w: 300, h: 200, W0: 300, H0: 118 });
  const hits = useRef<{ x: number; y: number; r: number; pins: Pin[] }[]>([]);
  const frame = useRef(0);
  const [layers, setLayers] = useState(() => JSON.parse(localStorage.getItem('atlas:layers') || '{"cities":true,"sights":true,"wish":true}'));
  const [showLayers, setShowLayers] = useState(false);
  useEffect(() => localStorage.setItem('atlas:layers', JSON.stringify(layers)), [layers]);

  const props = useRef({ status, pins, selected, layers, pickPoint });
  props.current = { status, pins, selected, layers, pickPoint };

  const proj = (lon: number, lat: number): [number, number] => {
    const { W0, H0 } = size.current;
    const t = tRef.current;
    return [t.x + t.k * ((lon + 180) / 360) * W0, t.y + t.k * ((LAT0 - lat) / LATS) * H0];
  };
  const inv = (x: number, y: number): [number, number] => {
    const { W0, H0 } = size.current;
    const t = tRef.current;
    return [((x - t.x) / t.k / W0) * 360 - 180, LAT0 - ((y - t.y) / t.k / H0) * LATS];
  };

  const draw = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const cv = canvas.current;
      if (!cv) return;
      const ctx = cv.getContext('2d')!;
      const dpr = window.devicePixelRatio || 1;
      const { w, h, W0 } = size.current;
      const { status, pins, selected, layers, pickPoint } = props.current;
      const t = tRef.current;
      const col = { bg: css('--bg'), land: css('--land'), acc: css('--accent'), wish: css('--wish'), text: css('--text'), ink: css('--accent-ink') };
      const colorOf = (code: string) => {
        const s = status(code);
        if (s === 'visited') return col.acc;
        if (s === 'layover') return col.acc + '66';
        if (s === 'wish' && layers.wish) return col.wish;
        return col.land;
      };
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col.bg;
      ctx.fillRect(0, 0, w, h);
      const cell = (W0 / 360) * t.k;
      const aDots = t.k < 3 ? 1 : t.k > 6 ? 0 : (6 - t.k) / 3;

      if (aDots < 1) {
        ctx.globalAlpha = 1 - aDots;
        for (const [code, rings] of Object.entries(geo.shapes)) {
          const boxes = geo.bbox.get(code)!;
          const c = colorOf(code);
          ctx.beginPath();
          let any = false;
          rings.forEach((r, i) => {
            const [x0, x1, y0, y1] = boxes[i];
            const [ax, ay] = proj(x0, y1), [bx, by] = proj(x1, y0);
            if (bx < 0 || ax > w || by < 0 || ay > h) return;
            any = true;
            r.forEach(([lon, lat], j) => {
              const [x, y] = proj(lon, lat);
              if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y);
            });
            ctx.closePath();
          });
          if (!any) continue;
          ctx.fillStyle = c;
          ctx.fill();
          ctx.strokeStyle = col.bg;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
      if (aDots > 0) {
        ctx.globalAlpha = aDots;
        const groups = new Map<string, Path2D>();
        const r = Math.max(0.8, cell * 0.36);
        for (const [lon, lat, code] of geo.dots) {
          const [x, y] = proj(lon, lat);
          if (x < -5 || y < -5 || x > w + 5 || y > h + 5) continue;
          const c = colorOf(code);
          let p = groups.get(c);
          if (!p) groups.set(c, (p = new Path2D()));
          p.moveTo(x + r, y);
          p.arc(x, y, r, 0, Math.PI * 2);
        }
        for (const [c, p] of groups) { ctx.fillStyle = c; ctx.fill(p); }
      }
      ctx.globalAlpha = 1;

      if (selected && geo.shapes[selected]) {
        ctx.beginPath();
        for (const r of geo.shapes[selected]) {
          r.forEach(([lon, lat], j) => { const [x, y] = proj(lon, lat); if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
          ctx.closePath();
        }
        ctx.strokeStyle = col.text;
        ctx.lineWidth = 2;
        ctx.shadowColor = col.acc;
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // pines: solo al acercarse, agrupados para que el mapa no se llene
      hits.current = [];
      if (t.k >= 3.5) {
        const visible = pins.filter((p) => p.kind !== 'home' && (p.kind === 'city' ? layers.cities : layers.sights));
        const cellPx = 46;
        const buckets = new Map<string, { x: number; y: number; pins: Pin[] }>();
        for (const p of visible) {
          const [x, y] = proj(p.lon, p.lat);
          if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
          const key = Math.floor(x / cellPx) + ':' + Math.floor(y / cellPx);
          const b = buckets.get(key);
          if (b) { b.pins.push(p); b.x = (b.x * (b.pins.length - 1) + x) / b.pins.length; b.y = (b.y * (b.pins.length - 1) + y) / b.pins.length; }
          else buckets.set(key, { x, y, pins: [p] });
        }
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const b of buckets.values()) {
          if (b.pins.length > 1) {
            ctx.beginPath(); ctx.arc(b.x, b.y, 14, 0, Math.PI * 2);
            ctx.fillStyle = col.acc; ctx.shadowColor = col.acc; ctx.shadowBlur = 12; ctx.fill(); ctx.shadowBlur = 0;
            ctx.fillStyle = col.ink; ctx.font = '800 12px Manrope, sans-serif';
            ctx.fillText(String(b.pins.length), b.x, b.y + 0.5);
            hits.current.push({ x: b.x, y: b.y, r: 22, pins: b.pins });
          } else {
            const p = b.pins[0];
            ctx.beginPath();
            if (p.kind === 'city') ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
            else { ctx.moveTo(b.x, b.y - 8); ctx.lineTo(b.x + 8, b.y); ctx.lineTo(b.x, b.y + 8); ctx.lineTo(b.x - 8, b.y); ctx.closePath(); }
            ctx.fillStyle = p.kind === 'sightWish' ? col.wish : p.kind === 'sight' ? col.acc : col.text;
            ctx.shadowColor = col.acc; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0;
            ctx.lineWidth = 2; ctx.strokeStyle = col.bg; ctx.stroke();
            if (t.k >= 8) {
              ctx.font = '700 12px Manrope, sans-serif'; ctx.fillStyle = col.text;
              ctx.fillText(p.label, b.x, b.y + 18);
            }
            hits.current.push({ x: b.x, y: b.y, r: 20, pins: [p] });
          }
        }
      }
      // casas: siempre visibles al acercarse, con forma de casita y sin agrupar
      if (t.k >= 3.5 && layers.cities) {
        for (const p of pins) {
          if (p.kind !== 'home') continue;
          const [x, y] = proj(p.lon, p.lat);
          if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
          ctx.beginPath();
          ctx.moveTo(x, y - 10); ctx.lineTo(x + 9, y - 2); ctx.lineTo(x + 6, y - 2); ctx.lineTo(x + 6, y + 7);
          ctx.lineTo(x - 6, y + 7); ctx.lineTo(x - 6, y - 2); ctx.lineTo(x - 9, y - 2); ctx.closePath();
          ctx.fillStyle = col.text; ctx.shadowColor = col.acc; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0;
          ctx.lineWidth = 2; ctx.strokeStyle = col.bg; ctx.stroke();
          if (t.k >= 6) {
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.font = '700 12px Manrope, sans-serif'; ctx.fillStyle = col.text;
            ctx.fillText(p.label, x, y + 19);
          }
        }
      }
      if (pickPoint) {
        const [x, y] = proj(pickPoint.lon, pickPoint.lat);
        ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.fillStyle = col.wish; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = col.bg; ctx.stroke();
      }
    });
  }, [geo]); // eslint-disable-line react-hooks/exhaustive-deps

  const animateTo = useCallback((target: ZoomTransform) => {
    const cv = canvas.current, z = zRef.current;
    if (!cv || !z) return;
    const from = tRef.current, t0 = performance.now(), dur = 700;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      const k = from.k * Math.pow(target.k / from.k, e);
      const x = from.x + (target.x - from.x) * e, y = from.y + (target.y - from.y) * e;
      z.transform(select(cv), zoomIdentity.translate(x, y).scale(k));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, []);

  const fitTransform = (lon0: number, lon1: number, lat0: number, lat1: number, maxK = 14) => {
    const { w, h, W0, H0 } = size.current;
    const bw = ((lon1 - lon0) / 360) * W0, bh = ((lat1 - lat0) / LATS) * H0;
    const k = Math.max(1, Math.min(maxK, (w * 0.7) / Math.max(bw, 1), (h * 0.7) / Math.max(bh, 1)));
    const cx = (((lon0 + lon1) / 2 + 180) / 360) * W0, cy = ((LAT0 - (lat0 + lat1) / 2) / LATS) * H0;
    return zoomIdentity.translate(w / 2 - cx * k, h / 2 - cy * k).scale(k);
  };
  const world = () => {
    const { h, H0 } = size.current;
    return zoomIdentity.translate(0, Math.max(0, (h - H0) / 2));
  };
  const home = () => {
    const { w, h, W0, H0 } = size.current;
    // En el móvil el mapa llena el alto y se desliza a los lados, centrado en casa.
    const k = Math.max(1, Math.min(h / H0, 2.6));
    if (k === 1) return zoomIdentity.translate(0, Math.max(0, (h - H0) / 2));
    const cx = center ? ((center.lon + 180) / 360) * W0 * k : (W0 * k) / 2;
    const x = Math.min(0, Math.max(w - W0 * k, w / 2 - cx));
    return zoomIdentity.translate(x, (h - H0 * k) / 2).scale(k);
  };

  useImperativeHandle(ref, () => ({
    flyTo(code) {
      const b = countryBounds(geo, code);
      if (b) animateTo(fitTransform(b[0], b[1], b[2], b[3]));
    },
    flyToPoint(lat, lon, k = 8) {
      animateTo(fitTransform(lon - 180 / k, lon + 180 / k, lat - 70 / k, lat + 70 / k, k));
    },
    reset() { animateTo(world()); },
  }));

  // tamaño y zoom
  useEffect(() => {
    const cv = canvas.current!, el = wrap.current!;
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      const W0 = w;
      size.current = { w, h, W0, H0: (W0 * LATS) / 360 };
      const dpr = window.devicePixelRatio || 1;
      cv.width = w * dpr; cv.height = h * dpr;
      const { H0 } = size.current;
      const z = d3zoom<HTMLCanvasElement, unknown>()
        .scaleExtent([1, 60])
        .translateExtent([[-W0 * 0.1, -Math.max(80, h - H0)], [W0 * 1.1, H0 + Math.max(80, h - H0)]])
        .clickDistance(6)
        .on('zoom', (e) => { tRef.current = e.transform; draw(); });
      zRef.current = z;
      select(cv).call(z);
      z.transform(select(cv), tRef.current.k === 1 && tRef.current.x === 0 ? home() : tRef.current);
      draw();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    return () => { ro.disconnect(); select(cv).on('.zoom', null); };
  }, [draw]);

  useEffect(() => { draw(); }, [draw, status, pins, selected, layers, pickPoint, version]);
  useEffect(() => {
    const mq = new MutationObserver(draw);
    mq.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mq.disconnect();
  }, [draw]);

  const onClick = (e: React.MouseEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    setShowLayers(false);
    const hit = hits.current.find((hh) => (hh.x - x) ** 2 + (hh.y - y) ** 2 < hh.r ** 2);
    if (hit && !onPick) {
      if (hit.pins.length > 1) {
        const lats = hit.pins.map((p) => p.lat), lons = hit.pins.map((p) => p.lon);
        animateTo(fitTransform(Math.min(...lons) - 0.3, Math.max(...lons) + 0.3, Math.min(...lats) - 0.3, Math.max(...lats) + 0.3, 20));
      } else onPin?.(hit.pins[0], { x, y });
      return;
    }
    const [lon, lat] = inv(x, y);
    if (onPick) { onPick(lat, lon); return; }
    onCountry?.(countryAt(geo, lon, lat), { x, y });
  };

  return (
    <div className="map-wrap" ref={wrap} style={{ height }}>
      <canvas ref={canvas} onClick={onClick} aria-label="Mapa del mundo. Pellizca para acercar y toca un país para abrirlo." role="img" />
      {layersUI && (
        <div className="map-tools">
          <button className="iconbtn" aria-label="Capas del mapa" onClick={() => setShowLayers((v) => !v)}><Icon name="layers" size={20} /></button>
          <button className="iconbtn" aria-label="Ver el mundo entero" onClick={() => animateTo(tRef.current.k > 1.05 ? world() : home())}><Icon name="globe" size={20} /></button>
        </div>
      )}
      {showLayers && (
        <div className="layers">
          {([['cities', 'Ciudades'], ['sights', 'Imprescindibles'], ['wish', 'Deseos']] as const).map(([k, l]) => (
            <label key={k}>{l}
              <input type="checkbox" className="switch" checked={layers[k]} onChange={(e) => setLayers({ ...layers, [k]: e.target.checked })} />
            </label>
          ))}
          <span className="small muted" style={{ padding: '2px 10px 8px' }}>Los pines salen al acercarte</span>
        </div>
      )}
    </div>
  );
});
