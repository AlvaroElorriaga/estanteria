import { Link } from 'react-router-dom';
import { useStore } from '../store/Store';
import { Stamp } from '../components/Stamp';

export function Passport() {
  const { geo, stats, challenges } = useStore();
  if (!geo || !stats) return null;
  const items = [...stats.visitedAll]
    .map((c) => ({ c: geo.byCode.get(c)!, date: stats.byCountry.get(c)?.firstDate }))
    .filter((x) => x.c)
    .sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'));
  const done = challenges.filter((c) => c.done);
  return (
    <div className="page">
      <h1>Pasaporte</h1>
      <span className="muted" style={{ marginTop: -8 }}>Un sello por cada país, con la fecha de tu primera visita.</span>
      {items.length === 0 && <div className="empty">Tu pasaporte está vacío. ¡Marca tu primer país!</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8, justifyItems: 'center',
        background: 'var(--surface)', borderRadius: 18, padding: 12 }}>
        {items.map(({ c, date }) => (
          <Link key={c.code} to={'/pais/' + c.code} aria-label={c.name}><Stamp code={c.code} name={c.name} cont={c.cont} date={date} /></Link>
        ))}
        {done.map((ch) => <Stamp key={ch.id} code={ch.id} name={ch.title} cont="Reto" date={ch.date} />)}
      </div>
    </div>
  );
}
