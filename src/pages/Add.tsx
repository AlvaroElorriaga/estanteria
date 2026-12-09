import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store/Store';
import { Icon } from '../components/Icon';
import { BackHeader, Cover, Sheet } from '../components/ui';
import { AddFlow } from '../components/AddFlow';
import { searchBooks, searchMovies, searchSeries, type Hit } from '../lib/catalog';
import type { Kind } from '../types';

const TITLE: Record<Kind, string> = { book: 'Añadir libro', movie: 'Añadir película', series: 'Añadir serie' };

export function Add() {
  const { kind = 'book' } = useParams() as { kind: Kind };
  const nav = useNavigate();
  const { settings } = useStore();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [pick, setPick] = useState<Hit | null>(null);
  const [manual, setManual] = useState(false);
  const seq = useRef(0);
  const needsKey = kind !== 'book' && !settings.tmdbKey;

  useEffect(() => { setHits([]); setQ(''); setErr(''); }, [kind]);
  useEffect(() => {
    if (q.trim().length < 2 || needsKey) { setHits([]); return; }
    const n = ++seq.current;
    const t = setTimeout(async () => {
      setBusy(true); setErr('');
      try {
        const r = kind === 'book' ? await searchBooks(q) : kind === 'movie' ? await searchMovies(settings.tmdbKey!, q) : await searchSeries(settings.tmdbKey!, q);
        if (n === seq.current) setHits(r);
      } catch (e) { if (n === seq.current) setErr((e as Error).message || 'No se pudo buscar. ¿Hay conexión?'); }
      if (n === seq.current) setBusy(false);
    }, 400);
    return () => clearTimeout(t);
  }, [q, kind, settings.tmdbKey, needsKey]);

  return (
    <div className="page">
      <BackHeader title={TITLE[kind]} right={kind === 'book' ? <button className="btn small ghost" onClick={() => nav('/escanear')}><Icon name="barcode" size={18} /> Escanear</button> : null} />
      {needsKey ? (
        <div className="card stack">
          <b>Falta la clave de TMDB</b>
          <span className="small muted">Para buscar películas y series (y sus pósters) la app usa TMDB, que es gratis. Pega tu clave en Ajustes; mientras tanto puedes añadirla a mano.</span>
          <div className="row"><button className="btn small primary" onClick={() => nav('/ajustes')}>Ir a Ajustes</button><button className="btn small ghost" onClick={() => setManual(true)}>Añadir a mano</button></div>
        </div>
      ) : (
        <div className="row" style={{ position: 'relative' }}>
          <span style={{ position: 'absolute', left: 14, color: 'var(--faint)', display: 'flex' }}><Icon name="search" size={18} /></span>
          <input className="input" autoFocus style={{ paddingLeft: 40 }} placeholder={kind === 'book' ? 'Título, autor o ISBN' : 'Título'} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
        </div>
      )}
      {busy && <span className="small muted">Buscando…</span>}
      {err && <span className="small" style={{ color: 'var(--danger)' }}>{err}</span>}
      <div className="cover-grid">
        {hits.map((h, n) => (
          <button key={n} className="tile" onClick={() => setPick(h)}>
            <Cover item={h} />
            <span className="small" style={{ fontWeight: 600, lineHeight: 1.2 }}>{h.title}</span>
            <span className="s">{[h.creator?.split(',')[0], h.year].filter(Boolean).join(' · ')}</span>
          </button>
        ))}
      </div>
      {!needsKey && q.length >= 2 && !busy && <button className="btn ghost small" onClick={() => setManual(true)}>¿No sale? Añadir a mano</button>}
      <AddFlow hit={pick} onClose={() => setPick(null)} />
      <ManualSheet open={manual} onClose={() => setManual(false)} kind={kind} initial={q} onDone={(h) => { setManual(false); setPick(h); }} />
    </div>
  );
}

function ManualSheet({ open, onClose, kind, initial, onDone }: { open: boolean; onClose: () => void; kind: Kind; initial: string; onDone: (h: Hit) => void }) {
  const [t, setT] = useState(''); const [c, setC] = useState(''); const [y, setY] = useState(''); const [n, setN] = useState('');
  useEffect(() => { if (open) { setT(initial); setC(''); setY(''); setN(''); } }, [open, initial]);
  return (
    <Sheet open={open} onClose={onClose} title="Añadir a mano">
      <label className="field">Título<input className="input" value={t} onChange={(e) => setT(e.target.value)} /></label>
      <label className="field">{kind === 'book' ? 'Autor' : kind === 'movie' ? 'Director' : 'Creador o plataforma'}<input className="input" value={c} onChange={(e) => setC(e.target.value)} /></label>
      <div className="grid2">
        <label className="field">Año<input className="input" inputMode="numeric" value={y} onChange={(e) => setY(e.target.value)} /></label>
        <label className="field">{kind === 'book' ? 'Páginas' : kind === 'movie' ? 'Minutos' : 'Temporadas'}<input className="input" inputMode="numeric" value={n} onChange={(e) => setN(e.target.value)} /></label>
      </div>
      <button className="btn primary" disabled={!t.trim()} onClick={() => {
        const num = parseInt(n, 10) || undefined;
        onDone({ kind, title: t.trim(), creator: c.trim() || undefined, year: parseInt(y, 10) || undefined,
          ...(kind === 'book' ? { pages: num } : kind === 'movie' ? { runtime: num } : { seasons: num }) });
      }}>Siguiente</button>
    </Sheet>
  );
}
