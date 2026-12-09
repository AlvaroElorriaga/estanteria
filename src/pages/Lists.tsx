import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../store/Store';
import { Icon } from '../components/Icon';
import { KindSeg, StarsView, colorFor } from '../components/ui';
import { SORTS, lastDate, sortItems, type SortKey } from '../lib/sort';
import { fmtRating, norm } from '../lib/ids';
import { STATUS_LABEL, type Kind } from '../types';

export function Lists() {
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const kind = (sp.get('tipo') as Kind) || 'book';
  const sort = (sp.get('orden') as SortKey) || 'recent';
  const { items } = useStore();
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [yearF, setYearF] = useState('');
  const [limit, setLimit] = useState(150);
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); n.set(k, v); setSp(n, { replace: true }); setLimit(150); };

  const years = useMemo(() => [...new Set(items.filter((i) => i.kind === kind).flatMap((i) => i.log.map((l) => l.date?.slice(0, 4))).filter(Boolean) as string[])].sort().reverse(), [items, kind]);
  const list = useMemo(() => {
    const nq = norm(q);
    const base = items.filter((i) => i.kind === kind
      && (status === 'all' || i.status === status)
      && (!yearF || i.log.some((l) => l.date?.startsWith(yearF)))
      && (!nq || norm(i.title + ' ' + (i.originalTitle ?? '') + ' ' + (i.creator ?? '') + ' ' + (i.tags ?? []).join(' ')).includes(nq)));
    return sortItems(base, sort);
  }, [items, kind, status, q, sort, yearF]);

  return (
    <div className="page">
      <h1>Listas</h1>
      <KindSeg value={kind} onChange={(k) => { set('tipo', k); setStatus('all'); }} />
      <div className="row" style={{ position: 'relative' }}>
        <span style={{ position: 'absolute', left: 14, color: 'var(--faint)', display: 'flex' }}><Icon name="search" size={18} /></span>
        <input className="input" style={{ paddingLeft: 40 }} placeholder="Buscar título, autor, etiqueta…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
      </div>
      <div className="hscroll">
        {SORTS.map((s) => (
          <button key={s.k} className={'chip' + (sort === s.k ? ' on' : '')} onClick={() => set('orden', s.k)}>{s.label}</button>
        ))}
      </div>
      <div className="row wrap" style={{ gap: 8 }}>
        <select className="input" style={{ height: 36, width: 'auto', fontSize: 14, padding: '0 10px' }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Estado">
          <option value="all">Todos los estados</option>
          {Object.entries(STATUS_LABEL[kind]).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <select className="input" style={{ height: 36, width: 'auto', fontSize: 14, padding: '0 10px' }} value={yearF} onChange={(e) => setYearF(e.target.value)} aria-label="Año">
          <option value="">Cualquier año</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <span className="small muted">{list.length}</span>
      </div>

      <div>
        {list.slice(0, limit).map((i, n) => (
          <button key={i.id} className="lrow" onClick={() => nav('/item/' + i.id)}>
            <span className="n">{n + 1}</span>
            <span className="mini" style={{ background: colorFor(i.title) }}>{i.cover && <img src={i.cover} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.display = 'none')} />}</span>
            <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
              <span className="tt">{i.title}</span>
              <span className="small muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {[i.creator, i.year, sort === 'recent' && lastDate(i) ? lastDate(i).split('-').reverse().join('/') : null, i.log.length > 1 ? `×${i.log.length}` : null].filter(Boolean).join(' · ')}
              </span>
              {i.status !== 'read' && i.status !== 'watched' && <span className="tiny" style={{ color: 'var(--accent)' }}>{STATUS_LABEL[i.kind][i.status]}</span>}
            </span>
            {i.rating != null && (
              <span className="stack" style={{ gap: 2, alignItems: 'flex-end' }}>
                <span className="score">{fmtRating(i.rating)}</span>
                <StarsView value={i.rating} size={10} />
              </span>
            )}
          </button>
        ))}
        {list.length > limit && <button className="btn ghost" style={{ width: '100%', marginTop: 12 }} onClick={() => setLimit(limit + 300)}>Ver más ({list.length - limit})</button>}
        {!list.length && <div className="empty">Nada por aquí.</div>}
      </div>
    </div>
  );
}
