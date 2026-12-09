import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../store/Store';
import { KindSeg, colorFor } from '../components/ui';
import { mainGenre, sortItems } from '../lib/sort';
import { STATUS_LABEL, type Item, type Kind } from '../types';

function hash(s: string) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }

function spineSize(i: Item) {
  const h = hash(i.title);
  if (i.kind === 'book') {
    const p = i.pages ?? 250;
    return { w: Math.round(Math.min(44, Math.max(18, 14 + p / 22))), h: 96 + (h % 28) };
  }
  if (i.kind === 'series') return { w: 22 + 6 * Math.min(5, i.seasons ?? 1), h: 116 };
  return { w: Math.round(Math.min(34, Math.max(20, (i.runtime ?? 110) / 5))), h: 108 + (h % 10) };
}

type Group = 'genre' | 'creator' | 'decade';

export function Shelf() {
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const kind = (sp.get('tipo') as Kind) || 'book';
  const { items } = useStore();
  const [status, setStatus] = useState<string>('done');
  const [group, setGroup] = useState<Group>('genre');
  const statuses = STATUS_LABEL[kind];

  const shelves = useMemo(() => {
    const list = items.filter((i) => i.kind === kind && (status === 'all' || (status === 'done' ? i.status === 'read' || i.status === 'watched' : i.status === status)));
    const m = new Map<string, Item[]>();
    for (const i of list) {
      const g = group === 'genre' ? mainGenre(i)
        : group === 'creator' ? (i.creator?.split(',')[0].trim() || 'Desconocido')
        : i.year ? `Años ${Math.floor(i.year / 10) * 10}` : 'Sin año';
      if (!m.has(g)) m.set(g, []);
      m.get(g)!.push(i);
    }
    const arr = [...m.entries()].map(([name, its]) => ({ name, items: sortItems(its, 'title') }));
    if (group === 'decade') return arr.sort((a, b) => b.name.localeCompare(a.name));
    // los grupos de una sola cosa van juntos al final, en «Otros»
    const big = arr.filter((g) => g.items.length > 1 || arr.length < 12).sort((a, b) => b.items.length - a.items.length);
    const small = arr.filter((g) => !big.includes(g)).flatMap((g) => g.items);
    if (small.length) big.push({ name: 'Otros', items: sortItems(small, 'title') });
    // «Sin género» siempre al final
    const last = (n: string) => (n === 'Sin género' || n === 'Desconocido' ? 2 : n === 'Otros' ? 1 : 0);
    return big.sort((a, b) => last(a.name) - last(b.name));
  }, [items, kind, status, group]);

  const doneLabel = kind === 'book' ? 'Leídos' : kind === 'movie' ? 'Vistas' : 'Vistas';
  const setKind = (k: Kind) => { setSp({ tipo: k }, { replace: true }); setStatus('done'); };

  return (
    <div className="page">
      <h1 className="serif">Mi estantería</h1>
      <KindSeg value={kind} onChange={setKind} />
      <div className="hscroll">
        <button className={'chip' + (status === 'done' ? ' on' : '')} onClick={() => setStatus('done')}>{doneLabel}</button>
        {Object.entries(statuses).filter(([k]) => k !== 'read' && k !== 'watched').map(([k, l]) => (
          <button key={k} className={'chip' + (status === k ? ' on' : '')} onClick={() => setStatus(k)}>{l}</button>
        ))}
        <button className={'chip' + (status === 'all' ? ' on' : '')} onClick={() => setStatus('all')}>Todo</button>
      </div>
      <div className="row small muted">
        Ordenar estantes por
        <select className="input" style={{ height: 36, width: 'auto', fontSize: 14, padding: '0 10px' }} value={group} onChange={(e) => setGroup(e.target.value as Group)} aria-label="Ordenar estantes por">
          <option value="genre">Género</option>
          <option value="creator">{kind === 'book' ? 'Autor' : kind === 'movie' ? 'Director' : 'Creador'}</option>
          <option value="decade">Década</option>
        </select>
      </div>

      {!shelves.length && <div className="empty">Aquí no hay nada todavía.</div>}
      {shelves.map((s) => (
        <section key={s.name} className="stack" style={{ gap: 8 }}>
          <div className="between">
            <span className="serif" style={{ fontSize: 18, fontWeight: 600 }}>{s.name}</span>
            <span className="small muted">{s.items.length}</span>
          </div>
          <div className="shelf">
            {s.items.map((i) => {
              const z = spineSize(i);
              return (
                <button key={i.id} className="spine" title={i.title} aria-label={i.title} onClick={() => nav('/item/' + i.id)}
                  style={{ width: z.w, height: z.h, background: colorFor(i.title + (i.creator ?? '')), fontSize: z.w < 22 ? 10 : 11 }}>
                  <span>{i.title}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
