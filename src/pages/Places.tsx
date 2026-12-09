import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store/Store';
import { Icon } from '../components/Icon';
import { Thumb } from '../components/ui';
import { CONTINENTS, monthYear } from '../lib/stats';
import { countryMatches } from '../data/geo';
import type { Country } from '../types';

export function CountryRow({ c, right }: { c: Country; right?: React.ReactNode }) {
  const { stats } = useStore();
  const info = stats?.byCountry.get(c.code);
  const ph = info?.photoIds[0];
  const cities = info ? [...new Set(info.cities.map((x) => x.name))] : [];
  return (
    <Link to={'/pais/' + c.code} className="list-item">
      <span className="badge">{ph ? <Thumb id={ph} /> : c.cc2}</span>
      <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
        <span className="row" style={{ gap: 6 }}><b>{c.name}</b>{!c.counted && <span className="tag-terr">territorio</span>}</span>
        <span className="small muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {cities.length ? cities.join(', ') : info?.firstDate ? monthYear(info.firstDate) : c.cont}
        </span>
      </span>
      {right ?? <Icon name="chev" size={18} />}
    </Link>
  );
}

export function Places() {
  const { geo, stats } = useStore();
  const [tab, setTab] = useState<'v' | 'w' | 'a'>('v');
  const [q, setQ] = useState('');
  if (!geo || !stats) return null;
  const visited = [...stats.visitedAll].map((c) => geo.byCode.get(c)!).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
  const wish = stats.wish.map((c) => geo.byCode.get(c)!).filter(Boolean);
  const all = geo.countries.filter((c) => countryMatches(c.code, c.name, q));
  return (
    <div className="page">
      <div className="between"><h1>Lugares</h1><Link to="/marcar" className="btn ghost small"><Icon name="check" size={18} /> Marcar</Link></div>
      <div className="seg">
        <button className={tab === 'v' ? 'on' : ''} onClick={() => setTab('v')}>Visitados {visited.length}</button>
        <button className={tab === 'w' ? 'on' : ''} onClick={() => setTab('w')}>Deseos {wish.length}</button>
        <button className={tab === 'a' ? 'on' : ''} onClick={() => setTab('a')}>Todos</button>
      </div>
      {tab === 'v' && (visited.length ? visited.map((c) => <CountryRow key={c.code} c={c} />) : <div className="empty">Aún no hay países. Toca «Marcar» para empezar.</div>)}
      {tab === 'w' && (wish.length ? wish.map((c) => <CountryRow key={c.code} c={c} />) : <div className="empty">Abre un país y toca «Deseo» para guardarlo aquí.</div>)}
      {tab === 'a' && (
        <>
          <input className="input" placeholder="Buscar país o territorio" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar país" />
          {CONTINENTS.map((cont) => {
            const list = all.filter((c) => c.cont === cont);
            if (!list.length) return null;
            return (
              <section key={cont} className="stack">
                <h2 className="muted">{cont}</h2>
                {list.map((c) => (
                  <CountryRow key={c.code} c={c} right={stats.visitedAll.has(c.code) ? <span className="accent"><Icon name="check" /></span> : stats.wish.includes(c.code) ? <span style={{ color: 'var(--wish)' }}><Icon name="heart" /></span> : undefined} />
                ))}
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
