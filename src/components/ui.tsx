import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import type { Item, Kind } from '../types';
import { fmtRating } from '../lib/ids';

export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  // mientras está abierta, la barra de abajo se esconde y el fondo no se desplaza
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('sheet-open');
    return () => document.body.classList.remove('sheet-open');
  }, [open]);
  if (!open) return null;
  // se pinta fuera del contenido: en el iPhone, la zona con scroll la dejaba por debajo de la barra inferior
  return createPortal(
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        {title && (
          <div className="between">
            <h3>{title}</h3>
            <button className="iconbtn" aria-label="Cerrar" onClick={onClose}><Icon name="x" size={18} /></button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function BackHeader({ title, right, sub }: { title?: string; right?: ReactNode; sub?: ReactNode }) {
  const nav = useNavigate();
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="between">
        <button className="iconbtn" aria-label="Volver" onClick={() => (history.length > 1 ? nav(-1) : nav('/'))}><Icon name="back" size={20} /></button>
        <div className="row">{right}</div>
      </div>
      {(title || sub) && (
        <div className="stack" style={{ gap: 4 }}>
          {sub && <h2>{sub}</h2>}
          {title && <h1>{title}</h1>}
        </div>
      )}
    </div>
  );
}

const PALETTE = ['#2F4858', '#4A3B6B', '#6B3A2E', '#8A5A2B', '#3E4C5E', '#5A6E7A', '#2E4A3A', '#7A2E3A', '#4B3A2A', '#3A5A6E', '#5E5A3A', '#3A2E4A', '#2E5E6E', '#4A5A2E', '#5A2E2E', '#5A4A2E'];
export function colorFor(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return PALETTE[Math.abs(h) % PALETTE.length];
}

export function Cover({ item, style }: { item: Pick<Item, 'title' | 'cover'>; style?: React.CSSProperties }) {
  const [bad, setBad] = useState(false);
  return (
    <div className="cover" style={{ background: colorFor(item.title), ...style }}>
      <span className="t">{item.title}</span>
      {item.cover && !bad && <img src={item.cover} alt="" loading="lazy" onError={() => setBad(true)} />}
    </div>
  );
}

export function Tile({ item, sub, onClick }: { item: Item; sub?: string; onClick: () => void }) {
  return (
    <button className="tile" onClick={onClick} aria-label={item.title}>
      <Cover item={item} />
      {item.rating != null ? <span className="r">★ {fmtRating(item.rating)}</span> : sub ? null : <span className="r faint">·</span>}
      {sub && <span className="s">{sub}</span>}
    </button>
  );
}

const STAR = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z';

/** Estrellas de solo lectura con cuartos. */
export function StarsView({ value, size = 14 }: { value?: number; size?: number }) {
  const v = value ?? 0;
  return (
    <span className="stars" style={{ gap: 1 }} aria-label={value != null ? fmtRating(value) + ' estrellas' : 'Sin valorar'}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="star" style={{ width: size, height: size }}>
          <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} fill="var(--line)" /></svg>
          <span className="fill" style={{ width: Math.max(0, Math.min(1, v - (i - 1))) * 100 + '%' }}>
            <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} fill="var(--accent)" /></svg>
          </span>
        </span>
      ))}
    </span>
  );
}

/**
 * Valoración en cuartos: tocar una estrella pone la nota entera y cada toque
 * más sobre la misma baja un cuarto; deslizar el dedo por encima ajusta en cuartos.
 */
export function StarInput({ value, onChange, size = 46 }: { value?: number; onChange: (v: number) => void; size?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const v = value ?? 0;
  const fromX = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    return Math.max(0.25, Math.ceil(f * 20) / 4);
  };
  const tap = (i: number) => {
    // 4 → 3,75 → 3,5 → 3,25 → 4 …
    if (v > i - 1 && v <= i) onChange(v - 0.25 > i - 1 ? v - 0.25 : i);
    else onChange(i);
  };
  return (
    <div className="stack" style={{ gap: 10, alignItems: 'center' }}>
      <div
        ref={ref}
        className="stars"
        role="slider"
        aria-label="Valoración"
        aria-valuemin={0.25}
        aria-valuemax={5}
        aria-valuenow={v}
        aria-valuetext={fmtRating(v) + ' estrellas'}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') onChange(Math.min(5, v + 0.25));
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') onChange(Math.max(0.25, v - 0.25));
        }}
        onPointerDown={(e) => { drag.current = { x: e.clientX, moved: false }; (e.target as Element).setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          if (Math.abs(e.clientX - drag.current.x) > 6) drag.current.moved = true;
          if (drag.current.moved) onChange(fromX(e.clientX));
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (d && !d.moved) {
            const r = ref.current!.getBoundingClientRect();
            tap(Math.min(5, Math.max(1, Math.ceil(((e.clientX - r.left) / r.width) * 5))));
          }
        }}
        onPointerCancel={() => { drag.current = null; }}
      >
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className="star" style={{ width: size, height: size }}>
            <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} fill="var(--line)" /></svg>
            <span className="fill" style={{ width: Math.max(0, Math.min(1, v - (i - 1))) * 100 + '%' }}>
              <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} fill="var(--accent)" /></svg>
            </span>
          </span>
        ))}
      </div>
      <input type="range" min={0.25} max={5} step={0.25} value={v || 0.25} aria-label="Ajuste fino en cuartos"
        onChange={(e) => onChange(parseFloat(e.target.value))} style={{ maxWidth: size * 5 + 24 }} />
    </div>
  );
}

export const KIND_COLOR: Record<Kind, string> = { book: 'var(--book)', movie: 'var(--movie)', series: 'var(--series)' };

export function KindSeg({ value, onChange }: { value: Kind; onChange: (k: Kind) => void }) {
  return (
    <div className="seg" role="tablist">
      {(['book', 'movie', 'series'] as Kind[]).map((k) => (
        <button key={k} role="tab" aria-selected={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>
          {k === 'book' ? 'Libros' : k === 'movie' ? 'Películas' : 'Series'}
        </button>
      ))}
    </div>
  );
}

export const today = () => new Date().toISOString().slice(0, 10);
export const fmtDate = (d?: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  d ? new Date(d + 'T12:00:00').toLocaleDateString('es-ES', opts) : 'Sin fecha';
