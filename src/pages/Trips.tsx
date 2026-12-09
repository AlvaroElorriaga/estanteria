import { Link } from 'react-router-dom';
import { useStore } from '../store/Store';
import { Icon } from '../components/Icon';
import { Thumb } from '../components/ui';
import { days, shortDate } from '../lib/stats';

export function Trips() {
  const { stats, geo } = useStore();
  if (!stats || !geo) return null;
  const byYear = new Map<string, typeof stats.tripsSorted>();
  for (const t of stats.tripsSorted) {
    const y = t.start ? t.start.slice(0, 4) : 'Sin fecha';
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y)!.push(t);
  }
  return (
    <div className="page">
      <div className="between">
        <h1>Viajes</h1>
        <div className="row">
          <Link to="/desde-fotos" className="btn ghost small"><Icon name="photo" size={18} /> Desde fotos</Link>
          <Link to="/viaje/nuevo" className="btn primary small"><Icon name="plus" size={18} /> Nuevo</Link>
        </div>
      </div>
      {stats.tripsSorted.length === 0 && (
        <div className="empty stack" style={{ alignItems: 'center' }}>
          <Icon name="plane" size={40} />
          <span>Aún no has apuntado ningún viaje.</span>
          <span className="small">Puedes crearlo a mano o dejar que la app lo saque de tus fotos.</span>
        </div>
      )}
      {[...byYear.entries()].map(([year, list]) => (
        <section key={year} className="stack">
          <h2 className="muted">{year}</h2>
          {list.map((t) => {
            const ph = t.stops.flatMap((s) => s.photoIds ?? [])[0];
            const countries = [...new Set(t.stops.map((s) => geo.byCode.get(s.code)?.name).filter(Boolean))];
            return (
              <Link key={t.id} to={'/viaje/' + t.id} className="list-item">
                <span className="badge" style={{ width: 56, height: 56 }}>{ph ? <Thumb id={ph} /> : <Icon name="plane" />}</span>
                <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                  <b>{t.name}</b>
                  <span className="small muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{countries.join(', ') || 'Sin paradas'}</span>
                  {t.start && <span className="small muted">{shortDate(t.start)} · {days(t.start, t.end || t.start)} días</span>}
                </span>
                <Icon name="chev" size={18} />
              </Link>
            );
          })}
        </section>
      ))}
    </div>
  );
}
