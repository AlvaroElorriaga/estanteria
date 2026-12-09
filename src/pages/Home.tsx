import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/Store';
import { Icon } from '../components/Icon';
import { Cover, Tile, KIND_COLOR } from '../components/ui';
import { GoalsSheet } from '../components/Goals';
import { goalProgress } from '../lib/stats';
import { sortItems } from '../lib/sort';
import { KIND_LABEL, type Item, type Kind } from '../types';

const KINDS: Kind[] = ['book', 'movie', 'series'];

function nowText(i: Item) {
  if (i.kind === 'book') return i.progress && i.pages ? `p. ${i.progress} de ${i.pages}` : 'Leyendo';
  return i.curSeason ? `T${i.curSeason}${i.curEpisode ? ' · E' + i.curEpisode : ''}` : 'Viendo';
}
function nowPct(i: Item) {
  if (i.kind === 'book' && i.progress && i.pages) return Math.min(1, i.progress / i.pages);
  if (i.kind === 'series' && i.seasons) return Math.min(1, ((i.curSeason ?? 1) - 1 + (i.curEpisode ? 0.5 : 0)) / i.seasons);
  return 0;
}

export function Home() {
  const nav = useNavigate();
  const { items, goals, demo } = useStore();
  const year = new Date().getFullYear();
  const [goalsOpen, setGoalsOpen] = useState(false);
  const prog = useMemo(() => goalProgress(goals, items, year), [goals, items, year]);
  const current = items.filter((i) => i.status === 'reading' || i.status === 'watching');
  const recent = useMemo(() => Object.fromEntries(KINDS.map((k) => [k, sortItems(items.filter((i) => i.kind === k && i.log.length), 'recent').slice(0, 14)])) as Record<Kind, Item[]>, [items]);

  return (
    <div className="page">
      <div className="between">
        <h1>Estantería</h1>
        <div className="row">
          <button className="iconbtn" aria-label="Ajustes" onClick={() => nav('/ajustes')}><Icon name="gear" size={20} /></button>
        </div>
      </div>
      {demo && <div className="card small muted">Modo prueba: los datos se guardan solo en este dispositivo hasta que conectemos Firebase.</div>}

      {!items.length && (
        <div className="card empty">
          <Icon name="shelf" size={40} />
          <h3 style={{ color: 'var(--text)' }}>Tu estantería está vacía</h3>
          <span className="small">Trae tus libros de Goodreads y tus películas de Letterboxd, o empieza a añadir a mano.</span>
          <button className="btn primary" onClick={() => nav('/importar')}><Icon name="upload" size={18} /> Importar</button>
        </div>
      )}

      <section className="stack">
        <div className="between"><h2>Retos {year}</h2><button className="btn small ghost" onClick={() => setGoalsOpen(true)}><Icon name="edit" size={16} /> Editar</button></div>
        {prog.length ? (
          <div className="grid3">
            {KINDS.map((k) => {
              const p = prog.find((x) => x.goal.kind === k);
              if (!p) return <button key={k} className="card stack" style={{ border: 0, gap: 6, padding: 12, textAlign: 'left', color: 'var(--muted)' }} onClick={() => setGoalsOpen(true)}><span className="tiny" style={{ textTransform: 'uppercase', letterSpacing: '.06em' }}>{KIND_LABEL[k].many}</span><span className="small">Sin reto</span></button>;
              return (
                <button key={k} className="card stack" style={{ border: 0, gap: 6, padding: 12, textAlign: 'left', color: 'var(--text)' }} onClick={() => setGoalsOpen(true)}>
                  <span className="tiny muted" style={{ textTransform: 'uppercase', letterSpacing: '.06em' }}>{k === 'series' ? (p.goal.unit === 'series' ? 'Series' : 'Temporadas') : KIND_LABEL[k].many}</span>
                  <span className="display" style={{ fontSize: 22 }}>{p.done}<span className="small muted" style={{ fontWeight: 500 }}> / {p.goal.target}</span></span>
                  <div className="bar"><div style={{ width: p.pct * 100 + '%', background: KIND_COLOR[k] }} /></div>
                  <span className="tiny" style={{ color: p.ahead >= 0 ? 'var(--muted)' : 'var(--danger)' }}>{p.ahead >= 0 ? (p.ahead ? `+${p.ahead} sobre el ritmo` : 'Vas al ritmo') : `${-p.ahead} por detrás`}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <button className="card row" style={{ border: 0, color: 'var(--muted)', textAlign: 'left' }} onClick={() => setGoalsOpen(true)}>
            <Icon name="target" /> <span className="small">Ponte un reto para {year}: cuántos libros, películas o temporadas.</span>
          </button>
        )}
      </section>

      {current.length > 0 && (
        <section className="stack">
          <h2>Ahora mismo</h2>
          <div className="hscroll">
            {current.map((i) => (
              <button key={i.id} className="tile" style={{ width: 112, flex: 'none' }} onClick={() => nav('/item/' + i.id)}>
                <Cover item={i} />
                <span className="s">{nowText(i)}</span>
                <div className="bar"><div style={{ width: nowPct(i) * 100 + '%' }} /></div>
              </button>
            ))}
          </div>
        </section>
      )}

      {KINDS.map((k) => recent[k].length > 0 && (
        <section key={k} className="stack">
          <div className="between">
            <h2>{k === 'book' ? 'Últimos libros' : k === 'movie' ? 'Últimas películas' : 'Últimas series'}</h2>
            <button className="btn small ghost" onClick={() => nav('/listas?tipo=' + k)}>Ver todo</button>
          </div>
          <div className="hscroll">
            {recent[k].map((i) => (
              <div key={i.id} style={{ width: 96, flex: 'none' }}><Tile item={i} onClick={() => nav('/item/' + i.id)} /></div>
            ))}
          </div>
        </section>
      ))}

      <GoalsSheet open={goalsOpen} onClose={() => setGoalsOpen(false)} year={year} />
    </div>
  );
}
