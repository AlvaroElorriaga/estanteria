import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sheet, Cover } from './ui';
import { EntrySheet } from './EntrySheet';
import { useStore } from '../store/Store';
import type { Hit } from '../lib/catalog';
import { STATUS_CHOICES, findExisting, itemFromHit } from '../lib/create';
import type { Item, LogEntry, Status } from '../types';

/** Al elegir un resultado: ¿ya lo tienes? ¿leído, leyendo o pendiente? Si es «ya visto», pide las estrellas. */
export function AddFlow({ hit, onClose, source }: { hit: Hit | null; onClose: () => void; source?: Item['source'] }) {
  const nav = useNavigate();
  const { items, settings, saveItem, showToast } = useStore();
  const [pending, setPending] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const existing = hit ? findExisting(items, hit) : undefined;

  const choose = async (s: Status) => {
    if (!hit) return;
    setBusy(true);
    const it = await itemFromHit(hit, s, settings.tmdbKey, source);
    setBusy(false);
    if (s === 'read' || s === 'watched') { setPending(it); return; }
    await saveItem(it);
    showToast('Añadido a tu estantería');
    onClose();
    nav('/item/' + it.id);
  };
  const finish = async (e: LogEntry) => {
    if (!pending) return;
    const it: Item = { ...pending, log: [e], rating: e.rating, ...(pending.kind === 'series' && pending.seasons && e.season && e.season < pending.seasons ? { status: 'watching' as const, curSeason: e.season + 1 } : {}) };
    await saveItem(it);
    showToast('Añadido a tu estantería');
    setPending(null);
    onClose();
    nav('/item/' + it.id);
  };

  return (
    <>
      <Sheet open={!!hit && !pending} onClose={onClose} title="Añadir">
        {hit && (
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div style={{ width: 72, flex: 'none' }}><Cover item={hit} /></div>
            <div className="stack" style={{ gap: 4 }}>
              <b>{hit.title}</b>
              <span className="small muted">{[hit.creator, hit.year].filter(Boolean).join(' · ')}</span>
              {hit.overview && <span className="tiny muted" style={{ display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{hit.overview}</span>}
            </div>
          </div>
        )}
        {existing ? (
          <>
            <p className="small" style={{ margin: 0, color: 'var(--accent)' }}>Ya lo tienes en tu estantería.</p>
            <button className="btn primary" onClick={() => { onClose(); nav('/item/' + existing.id); }}>Abrir su ficha</button>
          </>
        ) : hit && STATUS_CHOICES[hit.kind].map((c, n) => (
          <button key={c.s} className={'btn ' + (n === 0 ? 'primary' : 'ghost')} disabled={busy} onClick={() => choose(c.s)}>{c.label}</button>
        ))}
      </Sheet>
      {pending && (
        <EntrySheet open onClose={() => setPending(null)} item={{ ...pending, seasons: pending.seasons }} onSave={finish} />
      )}
    </>
  );
}
