import { useEffect, useState } from 'react';
import { Sheet, StarInput, today } from './ui';
import { useStore } from '../store/Store';
import type { Item, LogEntry } from '../types';
import { uid } from '../lib/ids';

const WHERE: Record<Item['kind'], string[]> = {
  book: ['Papel', 'Kindle', 'Audiolibro', 'Biblioteca', 'Prestado'],
  movie: ['Cine', 'Netflix', 'HBO Max', 'Prime Video', 'Disney+', 'Filmin', 'Movistar+', 'Apple TV+', 'Televisión'],
  series: ['Netflix', 'HBO Max', 'Prime Video', 'Disney+', 'Filmin', 'Movistar+', 'Apple TV+', 'SkyShowtime', 'Televisión'],
};

/** Hoja para apuntar (o editar) una lectura / un visionado. Solo las estrellas son obligatorias. */
export function EntrySheet({ open, onClose, item, entry, onSave, onDelete }: {
  open: boolean; onClose: () => void; item: Pick<Item, 'kind' | 'title' | 'log' | 'seasons'>;
  entry?: LogEntry | null; onSave: (e: LogEntry) => void; onDelete?: () => void;
}) {
  const { settings, items } = useStore();
  const [e, setE] = useState<LogEntry>({ id: '' });
  const [more, setMore] = useState(false);
  useEffect(() => {
    if (!open) return;
    if (entry) { setE(entry); setMore(!!(entry.where || entry.withWho || entry.note)); return; }
    const nextSeason = item.kind === 'series' ? Math.min(item.seasons ?? 99, Math.max(0, ...item.log.map((l) => l.season ?? 0)) + 1) : undefined;
    setE({ id: uid(), date: today(), where: settings.defaultWhere[item.kind], rewatch: item.log.length > 0 && item.kind !== 'series' ? true : undefined, season: nextSeason });
    setMore(false);
  }, [open, entry, item, settings.defaultWhere]);

  // lo que más usas, primero
  const used = new Map<string, number>();
  items.filter((i) => i.kind === item.kind).forEach((i) => i.log.forEach((l) => l.where && used.set(l.where, (used.get(l.where) ?? 0) + 1)));
  const suggestions = [...new Set([...[...used.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w), ...WHERE[item.kind]])].slice(0, 10);
  const people = [...new Set(items.flatMap((i) => i.log.map((l) => l.withWho)).filter(Boolean) as string[])];

  const verb = item.kind === 'book' ? 'leíste' : 'viste';
  return (
    <Sheet open={open} onClose={onClose} title={entry ? 'Editar' : item.kind === 'book' ? 'Apuntar lectura' : item.kind === 'series' ? 'Apuntar temporada' : 'Apuntar visionado'}>
      <div className="small muted" style={{ marginTop: -8 }}>{item.title}</div>
      <StarInput value={e.rating} onChange={(rating) => setE({ ...e, rating })} />
      {e.rating == null && <span className="tiny faint" style={{ textAlign: 'center' }}>Toca o desliza sobre las estrellas. Cada toque en la misma estrella baja un cuarto.</span>}

      <div className="grid2">
        <label className="field">¿Cuándo lo {verb}?
          <input className="input" type="date" value={e.date ?? ''} max={today()} onChange={(x) => setE({ ...e, date: x.target.value || undefined })} />
        </label>
        {item.kind === 'series' ? (
          <label className="field">Temporada
            <input className="input" inputMode="numeric" value={e.season ?? ''} onChange={(x) => setE({ ...e, season: parseInt(x.target.value, 10) || undefined })} placeholder="Toda la serie" />
          </label>
        ) : (
          <label className="field">{item.kind === 'book' ? 'Relectura' : 'Revisionado'}
            <span className="row" style={{ height: 48 }}><input type="checkbox" className="switch" checked={!!e.rewatch} onChange={(x) => setE({ ...e, rewatch: x.target.checked || undefined })} /></span>
          </label>
        )}
      </div>

      {!more ? (
        <button className="btn ghost small" onClick={() => setMore(true)}>Añadir dónde, con quién o una nota (opcional)</button>
      ) : (
        <>
          <div className="field">Dónde
            <div className="row wrap" style={{ gap: 6 }}>
              {suggestions.map((w) => (
                <button key={w} type="button" className={'chip' + (e.where === w ? ' on' : '')} onClick={() => setE({ ...e, where: e.where === w ? undefined : w })}>{w}</button>
              ))}
            </div>
            <input className="input" placeholder="Otro sitio" value={e.where ?? ''} onChange={(x) => setE({ ...e, where: x.target.value || undefined })} />
          </div>
          <label className="field">Con quién
            <input className="input" list="people" placeholder="Solo, con amigos…" value={e.withWho ?? ''} onChange={(x) => setE({ ...e, withWho: x.target.value || undefined })} />
            <datalist id="people">{people.map((p) => <option key={p} value={p} />)}</datalist>
          </label>
          <label className="field">Nota o reseña
            <textarea className="input" placeholder="Una frase para acordarte, o una reseña larga" value={e.note ?? ''} onChange={(x) => setE({ ...e, note: x.target.value || undefined })} />
          </label>
        </>
      )}
      <button className="btn primary" disabled={e.rating == null} onClick={() => { onSave(e); onClose(); }}>Guardar</button>
      {onDelete && <button className="btn danger" onClick={() => { onDelete(); onClose(); }}>Borrar esta entrada</button>}
    </Sheet>
  );
}
