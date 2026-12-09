import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store/Store';
import { Icon } from '../components/Icon';
import { BackHeader, Cover, Sheet, StarInput, StarsView, fmtDate, KIND_COLOR } from '../components/ui';
import { EntrySheet } from '../components/EntrySheet';
import { CoverPicker } from '../components/CoverPicker';
import { fmtRating } from '../lib/ids';
import { genreLabel } from '../lib/sort';
import { KIND_LABEL, STATUS_LABEL, type Item, type LogEntry, type Status } from '../types';

export function ItemPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { items, saveItem, deleteItem, showToast } = useStore();
  const item = items.find((i) => i.id === id);
  const [entry, setEntry] = useState<LogEntry | null | undefined>(undefined); // undefined = cerrada, null = nueva
  const [edit, setEdit] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [pickCover, setPickCover] = useState(false);
  if (!item) return <div className="page"><BackHeader /><div className="empty">No encuentro esto. Puede que lo hayas borrado.</div></div>;

  const save = (patch: Partial<Item>) => saveItem({ ...item, ...patch, updatedAt: new Date().toISOString() });
  const done = item.kind === 'book' ? 'read' : 'watched';
  const verbDone = item.kind === 'book' ? 'Lo he leído' : item.kind === 'movie' ? 'La he visto' : 'He visto una temporada';

  const saveEntry = (e: LogEntry) => {
    const exists = item.log.some((l) => l.id === e.id);
    const log = (exists ? item.log.map((l) => (l.id === e.id ? e : l)) : [...item.log, e]).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
    const last = [...log].reverse().find((l) => l.rating != null);
    const patch: Partial<Item> = { log, rating: last?.rating ?? item.rating };
    if (!exists) {
      if (item.kind !== 'series') { patch.status = done; patch.progress = undefined; }
      else if (item.seasons && e.season && e.season >= item.seasons) { patch.status = 'watched'; patch.curSeason = undefined; patch.curEpisode = undefined; }
      else if (item.status === 'want') patch.status = 'watching';
      if (item.kind === 'series' && e.season) { patch.curSeason = e.season + 1 <= (item.seasons ?? 99) ? e.season + 1 : undefined; patch.curEpisode = undefined; }
      showToast(item.kind === 'book' ? 'Lectura apuntada' : 'Apuntado');
    }
    save(patch);
  };
  const delEntry = (eid: string) => {
    const log = item.log.filter((l) => l.id !== eid);
    save({ log, status: log.length || item.kind === 'series' ? item.status : (item.kind === 'book' ? 'want' : 'want') });
  };

  // la estrella grande cambia la nota actual (y la de la última vez)
  const setRating = (r: number) => {
    const log = [...item.log];
    if (log.length) log[log.length - 1] = { ...log[log.length - 1], rating: r };
    save({ rating: r, log });
  };
  const setStatus = (s: Status) => {
    if ((s === 'read' || s === 'watched') && !item.log.length && item.kind !== 'series') { setEntry(null); return; }
    save({ status: s });
  };

  const meta = [
    item.creator, item.year,
    item.kind === 'book' && item.pages ? `${item.pages} págs.` : null,
    item.kind === 'movie' && item.runtime ? `${item.runtime} min` : null,
    item.kind === 'series' && item.seasons ? `${item.seasons} temporada${item.seasons > 1 ? 's' : ''}` : null,
  ].filter(Boolean).join(' · ');

  return (
    <div className="page">
      <BackHeader right={<>
        <button className="iconbtn" aria-label="Editar datos" onClick={() => setEdit(true)}><Icon name="edit" size={18} /></button>
      </>} />
      <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
        <div className="stack" style={{ width: 112, flex: 'none', gap: 6 }}>
          <button className="tile" onClick={() => setPickCover(true)} aria-label="Cambiar portada"><Cover item={item} /></button>
          <button className="btn small ghost" style={{ height: 32, fontSize: 12, padding: 0 }} onClick={() => setPickCover(true)}>Cambiar portada</button>
        </div>
        <div className="stack" style={{ gap: 6, minWidth: 0 }}>
          <span className="tiny" style={{ color: KIND_COLOR[item.kind], fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em' }}>{KIND_LABEL[item.kind].one}</span>
          <h1 style={{ fontSize: 24 }}>{item.title}</h1>
          {item.originalTitle && item.originalTitle !== item.title && <span className="small faint">{item.originalTitle}</span>}
          <span className="small muted">{meta}</span>
          {item.log.length > 1 && <span className="small muted">{item.kind === 'book' ? 'Leído' : 'Visto'} {item.log.length} veces</span>}
        </div>
      </div>

      <div className="hscroll">
        {Object.entries(STATUS_LABEL[item.kind]).map(([k, l]) => (
          <button key={k} className={'chip' + (item.status === k ? ' on' : '')} onClick={() => setStatus(k as Status)}>{l}</button>
        ))}
      </div>

      {(item.log.length > 0 || item.rating != null) && (
        <div className="card stack" style={{ alignItems: 'center', gap: 6 }}>
          <div className="between" style={{ width: '100%' }}>
            <span className="small" style={{ fontWeight: 600 }}>Tu valoración</span>
            <span className="display" style={{ fontSize: 30, color: 'var(--accent)' }}>{item.rating != null ? fmtRating(item.rating) : '–'}</span>
          </div>
          <StarInput value={item.rating} onChange={setRating} />
        </div>
      )}

      {item.status === 'reading' && item.kind === 'book' && (
        <div className="card stack">
          <span className="small" style={{ fontWeight: 600 }}>¿Por qué página vas?</span>
          <div className="row">
            <input className="input" inputMode="numeric" value={item.progress ?? ''} placeholder="Página" onChange={(e) => save({ progress: parseInt(e.target.value, 10) || undefined })} />
            <span className="muted small" style={{ whiteSpace: 'nowrap' }}>de {item.pages ?? '?'}</span>
          </div>
          {item.pages && item.progress ? <div className="bar"><div style={{ width: Math.min(100, (item.progress / item.pages) * 100) + '%' }} /></div> : null}
        </div>
      )}
      {item.status === 'watching' && item.kind === 'series' && (
        <div className="card stack">
          <span className="small" style={{ fontWeight: 600 }}>¿Por dónde vas?</span>
          <div className="grid2">
            <label className="field">Temporada<input className="input" inputMode="numeric" value={item.curSeason ?? ''} onChange={(e) => save({ curSeason: parseInt(e.target.value, 10) || undefined })} /></label>
            <label className="field">Capítulo<input className="input" inputMode="numeric" value={item.curEpisode ?? ''} onChange={(e) => save({ curEpisode: parseInt(e.target.value, 10) || undefined })} /></label>
          </div>
        </div>
      )}

      <button className="btn primary" onClick={() => setEntry(null)}>
        <Icon name="plus" size={18} /> {item.log.length && item.kind !== 'series' ? (item.kind === 'book' ? 'Lo he vuelto a leer' : 'La he vuelto a ver') : verbDone}
      </button>

      {item.log.length > 0 && (
        <section className="stack" style={{ gap: 0 }}>
          <h2 style={{ marginBottom: 6 }}>Diario</h2>
          {[...item.log].reverse().map((l) => (
            <button key={l.id} className="lrow" onClick={() => setEntry(l)} style={{ alignItems: 'flex-start' }}>
              <span className="stack" style={{ gap: 3, flex: 1, minWidth: 0 }}>
                <span className="row" style={{ gap: 8 }}>
                  <b className="small">{fmtDate(l.date)}</b>
                  {l.season && <span className="pill" style={{ background: 'var(--series)' }}>T{l.season}</span>}
                  {l.rewatch && <span className="pill" style={{ background: 'var(--surface2)', color: 'var(--muted)' }}>{item.kind === 'book' ? 'Relectura' : 'Otra vez'}</span>}
                </span>
                {(l.where || l.withWho) && <span className="small muted">{[l.where, l.withWho && 'con ' + l.withWho].filter(Boolean).join(' · ')}</span>}
                {l.note && <span className="small" style={{ whiteSpace: 'pre-wrap', color: 'var(--text)', opacity: 0.85 }}>{l.note}</span>}
              </span>
              {l.rating != null && <span className="stack" style={{ alignItems: 'flex-end', gap: 2 }}><span className="score">{fmtRating(l.rating)}</span><StarsView value={l.rating} size={10} /></span>}
            </button>
          ))}
        </section>
      )}

      {(item.genres?.length || item.tags?.length) ? (
        <section className="stack">
          <h2>Género y etiquetas</h2>
          <div className="row wrap" style={{ gap: 6 }}>
            {item.genres?.map((g) => <span key={g} className="chip">{genreLabel(g)}</span>)}
            {item.tags?.map((t) => <span key={t} className="chip" style={{ color: 'var(--muted)' }}>#{t}</span>)}
          </div>
        </section>
      ) : null}

      <button className="btn danger" onClick={() => setConfirmDel(true)}><Icon name="trash" size={18} /> Quitar de la estantería</button>

      <EntrySheet open={entry !== undefined} onClose={() => setEntry(undefined)} item={item} entry={entry}
        onSave={saveEntry} onDelete={entry ? () => delEntry(entry.id) : undefined} />
      <CoverPicker open={pickCover} onClose={() => setPickCover(false)} item={item} onPick={(cover) => save({ cover, coverMissing: undefined })} />
      <EditSheet open={edit} onClose={() => setEdit(false)} item={item} onSave={save} />
      <Sheet open={confirmDel} onClose={() => setConfirmDel(false)} title="¿Quitar de la estantería?">
        <p className="muted" style={{ margin: 0 }}>Se borra «{item.title}» con todo su diario. No se puede deshacer.</p>
        <button className="btn primary" style={{ background: 'var(--danger)' }} onClick={async () => { await deleteItem(item.id); nav(-1); }}>Quitar</button>
      </Sheet>
    </div>
  );
}

function EditSheet({ open, onClose, item, onSave }: { open: boolean; onClose: () => void; item: Item; onSave: (p: Partial<Item>) => void }) {
  const [f, setF] = useState(() => toForm(item));
  const [lastOpen, setLastOpen] = useState(false);
  if (open && !lastOpen) { setF(toForm(item)); setLastOpen(true); }
  if (!open && lastOpen) setLastOpen(false);
  const n = (s: string) => parseInt(s, 10) || undefined;
  const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
  const allTags = item.tags ?? [];
  return (
    <Sheet open={open} onClose={onClose} title="Editar datos">
      <label className="field">Título<input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
      <label className="field">{item.kind === 'book' ? 'Autor' : item.kind === 'movie' ? 'Director' : 'Creador'}<input className="input" value={f.creator} onChange={(e) => setF({ ...f, creator: e.target.value })} /></label>
      <div className="grid2">
        <label className="field">Año<input className="input" inputMode="numeric" value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })} /></label>
        {item.kind === 'book' && <label className="field">Páginas<input className="input" inputMode="numeric" value={f.pages} onChange={(e) => setF({ ...f, pages: e.target.value })} /></label>}
        {item.kind === 'movie' && <label className="field">Minutos<input className="input" inputMode="numeric" value={f.runtime} onChange={(e) => setF({ ...f, runtime: e.target.value })} /></label>}
        {item.kind === 'series' && <label className="field">Temporadas<input className="input" inputMode="numeric" value={f.seasons} onChange={(e) => setF({ ...f, seasons: e.target.value })} /></label>}
      </div>
      <label className="field">Géneros (separados por comas; el primero decide el estante)<input className="input" value={f.genres} onChange={(e) => setF({ ...f, genres: e.target.value })} /></label>
      {allTags.length > 0 && (
        <div className="row wrap" style={{ gap: 6 }}>
          <span className="tiny muted">Usar etiqueta como género:</span>
          {allTags.map((t) => <button key={t} className="chip" onClick={() => setF({ ...f, genres: [t, ...list(f.genres).filter((g) => g !== t)].join(', ') })}>{t}</button>)}
        </div>
      )}
      <label className="field">Etiquetas (separadas por comas)<input className="input" value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} /></label>
      <label className="field">Portada (enlace a una imagen)<input className="input" value={f.cover} onChange={(e) => setF({ ...f, cover: e.target.value })} placeholder="https://…" /></label>
      <button className="btn primary" disabled={!f.title.trim()} onClick={() => {
        onSave({ title: f.title.trim(), creator: f.creator.trim() || undefined, year: n(f.year), pages: n(f.pages), runtime: n(f.runtime), seasons: n(f.seasons),
          genres: list(f.genres).length ? list(f.genres) : undefined, tags: list(f.tags).length ? list(f.tags) : undefined, cover: f.cover.trim() || undefined, coverMissing: undefined });
        onClose();
      }}>Guardar</button>
    </Sheet>
  );
}
function toForm(i: Item) {
  return { title: i.title, creator: i.creator ?? '', year: String(i.year ?? ''), pages: String(i.pages ?? ''), runtime: String(i.runtime ?? ''), seasons: String(i.seasons ?? ''),
    genres: (i.genres ?? []).map(genreLabel).join(', '), tags: (i.tags ?? []).join(', '), cover: i.cover ?? '' };
}
