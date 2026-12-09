import { useEffect, useState } from 'react';
import { Sheet } from './ui';
import { useStore } from '../store/Store';
import type { Kind } from '../types';

const LABEL: Record<Kind, string> = { book: 'Libros', movie: 'Películas', series: 'Series' };

export function GoalsSheet({ open, onClose, year }: { open: boolean; onClose: () => void; year: number }) {
  const { goals, saveGoal, deleteGoal } = useStore();
  const [v, setV] = useState<Record<Kind, string>>({ book: '', movie: '', series: '' });
  const [unit, setUnit] = useState<'seasons' | 'series'>('seasons');
  useEffect(() => {
    if (!open) return;
    const g = (k: Kind) => goals.find((x) => x.id === `${year}-${k}`)?.target;
    setUnit(goals.find((x) => x.id === `${year}-series`)?.unit ?? 'seasons');
    setV({ book: String(g('book') ?? ''), movie: String(g('movie') ?? ''), series: String(g('series') ?? '') });
  }, [open, goals, year]);
  const save = async () => {
    for (const k of ['book', 'movie', 'series'] as Kind[]) {
      const n = parseInt(v[k], 10);
      const id = `${year}-${k}`;
      if (n > 0) await saveGoal({ id, year, kind: k, target: n, ...(k === 'series' ? { unit } : {}) });
      else if (goals.some((g) => g.id === id)) await deleteGoal(id);
    }
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={`Retos de ${year}`}>
      <p className="small muted" style={{ margin: 0 }}>Déjalo vacío si no quieres reto de algo. Las relecturas y revisionados también cuentan.</p>
      {(['book', 'movie', 'series'] as Kind[]).map((k) => (
        <label key={k} className="field">{LABEL[k]}
          <input className="input" inputMode="numeric" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value.replace(/\D/g, '') })} placeholder="Sin reto" />
        </label>
      ))}
      <div className="field">Las series cuentan por
        <div className="seg">
          <button className={unit === 'seasons' ? 'on' : ''} onClick={() => setUnit('seasons')}>Temporadas vistas</button>
          <button className={unit === 'series' ? 'on' : ''} onClick={() => setUnit('series')}>Series terminadas</button>
        </div>
      </div>
      <button className="btn primary" onClick={save}>Guardar</button>
    </Sheet>
  );
}
