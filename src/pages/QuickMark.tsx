import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/Store';
import { BackHeader } from '../components/ui';
import { CONTINENTS, fmtPct } from '../lib/stats';
import { countryMatches } from '../data/geo';

/** Carga rápida: marca con toques los países donde has estado. */
export function QuickMark() {
  const { geo, stats, marks, setMarks, withCelebration } = useStore();
  const nav = useNavigate();
  const [sel, setSel] = useState<Set<string>>(() => new Set(marks.filter((m) => m.status === 'visited').map((m) => m.id)));
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  if (!geo || !stats) return null;
  const locked = new Set([...stats.byCountry.keys()]);
  const all = new Set([...sel, ...locked]);
  const counted = [...all].filter((c) => geo.byCode.get(c)?.counted).length;
  const toggle = (c: string) => { const s = new Set(sel); if (s.has(c)) s.delete(c); else s.add(c); setSel(s); };
  const done = async () => {
    setBusy(true);
    const before = new Set(marks.filter((m) => m.status === 'visited').map((m) => m.id));
    const add = [...sel].filter((c) => !before.has(c));
    const del = [...before].filter((c) => !sel.has(c));
    await withCelebration(async () => {
      await setMarks(add, 'visited');
      await setMarks(del, null);
    });
    nav('/', { replace: true });
  };
  const list = geo.countries.filter((c) => countryMatches(c.code, c.name, q));
  return (
    <div className="page">
      <BackHeader title="Marcar países" />
      <div className="card between" style={{ position: 'sticky', top: 'calc(env(safe-area-inset-top) + 8px)', zIndex: 5 }}>
        <span><b className="accent" style={{ fontSize: 22 }}>{fmtPct(counted / stats.total)}</b> <span className="muted">· {counted} países</span></span>
        <button className="btn primary small" onClick={done} disabled={busy}>Listo</button>
      </div>
      <input className="input" placeholder="Buscar país" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar país" />
      {CONTINENTS.map((cont) => {
        const items = list.filter((c) => c.cont === cont);
        if (!items.length) return null;
        return (
          <section key={cont} className="stack" style={{ gap: 8 }}>
            <h2 className="muted">{cont}</h2>
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              {items.map((c) => {
                const on = all.has(c.code), lock = locked.has(c.code);
                return (
                  <button key={c.code} className={'chip' + (on ? ' on' : '')} disabled={lock} aria-pressed={on} onClick={() => toggle(c.code)}
                    style={{ minHeight: 40, fontWeight: 600 }}>
                    {c.name}{!c.counted && ' ·T'}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
      <span className="small muted">·T = territorio (no suma al %). Los países con viajes ya están marcados.</span>
    </div>
  );
}
