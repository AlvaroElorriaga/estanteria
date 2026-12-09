import { useEffect, useState } from 'react';
import { Sheet, Cover } from './ui';
import { useStore } from '../store/Store';
import { bookCoverCandidates, probeImage, searchMovies, searchSeries } from '../lib/catalog';
import type { Item } from '../types';

/** Elige la portada entre las que encuentran Google Books, Open Library o TMDB, o pega un enlace. */
export function CoverPicker({ open, onClose, item, onPick }: { open: boolean; onClose: () => void; item: Item; onPick: (url: string) => void }) {
  const { settings } = useStore();
  const [urls, setUrls] = useState<string[] | null>(null);
  const [q, setQ] = useState('');
  const [manual, setManual] = useState('');
  const [err, setErr] = useState('');

  const search = async (title: string) => {
    setUrls(null); setErr('');
    try {
      let found: string[] = [];
      if (item.kind === 'book') found = (await bookCoverCandidates({ title, creator: title === item.title ? item.creator : undefined, isbn: title === item.title ? item.isbn : undefined })).urls;
      else if (settings.tmdbKey) found = (await (item.kind === 'movie' ? searchMovies(settings.tmdbKey, title) : searchSeries(settings.tmdbKey, title))).map((h) => h.cover).filter(Boolean) as string[];
      else setErr('Para pósters de películas y series hace falta la clave de TMDB (Ajustes).');
      const ok = await Promise.all(found.slice(0, 18).map(async (u) => ((await probeImage(u)) ? u : null)));
      setUrls(ok.filter(Boolean) as string[]);
    } catch (e) { setErr((e as Error).message); setUrls([]); }
  };
  useEffect(() => { if (open) { setQ(item.title); setManual(''); search(item.title); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet open={open} onClose={onClose} title="Cambiar portada">
      <div className="row">
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar portada" onKeyDown={(e) => e.key === 'Enter' && search(q)} />
        <button className="btn ghost" onClick={() => search(q)}>Buscar</button>
      </div>
      {err && <span className="small" style={{ color: 'var(--danger)' }}>{err}</span>}
      {urls === null ? <span className="small muted">Buscando portadas…</span> : !urls.length ? <span className="small muted">No he encontrado ninguna. Prueba con el título original o en inglés, o pega un enlace abajo.</span> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
          {urls.map((u) => (
            <button key={u} className="tile" onClick={() => { onPick(u); onClose(); }} aria-label="Usar esta portada">
              <Cover item={{ title: '', cover: u }} />
            </button>
          ))}
        </div>
      )}
      <label className="field">O pega el enlace de una imagen
        <div className="row">
          <input className="input" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="https://…" />
          <button className="btn ghost" disabled={!/^https?:\/\//.test(manual)} onClick={() => { onPick(manual.trim()); onClose(); }}>Usar</button>
        </div>
      </label>
      <span className="tiny faint">Truco: en Google Imágenes, mantén pulsada la portada › «Copiar enlace de la imagen».</span>
    </Sheet>
  );
}
