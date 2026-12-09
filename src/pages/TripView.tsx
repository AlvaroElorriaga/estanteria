import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store/Store';
import { BackHeader, PhotoStrip, Stars } from '../components/ui';
import { Icon } from '../components/Icon';
import { days, fmtEur, shortDate } from '../lib/stats';
import { EXPENSE_KEYS, EXPENSE_LABEL } from '../types';

export function TripView() {
  const { id } = useParams();
  const { trips, geo, sights, saveTrip } = useStore();
  const nav = useNavigate();
  const t = trips.find((x) => x.id === id);
  if (!geo) return null;
  if (!t) return <div className="page"><BackHeader title="Viaje no encontrado" /></div>;
  const d = t.start ? days(t.start, t.end || t.start) : 0;
  const total = EXPENSE_KEYS.reduce((s, k) => s + (t.expenses?.[k] ?? 0), 0);
  const tripSights = sights.filter((s) => s.tripId === t.id);
  return (
    <div className="page">
      <BackHeader title={t.name} sub={t.start ? `${shortDate(t.start)} – ${shortDate(t.end)} · ${d} días` : undefined}
        right={<button className="btn ghost small" onClick={() => nav(`/viaje/${t.id}/editar`)}>Editar</button>} />
      {t.stops.map((s, i) => (
        <section key={s.id} className="card stack">
          <div className="between">
            <div className="stack" style={{ gap: 2 }}>
              <h2>{s.name}</h2>
              <Link to={'/pais/' + s.code} className="small" style={{ fontWeight: 600 }}>{geo.byCode.get(s.code)?.name}</Link>
            </div>
            {s.days ? <span className="chip">{s.days} días</span> : null}
          </div>
          <PhotoStrip ids={s.photoIds ?? []} onChange={(ids) => saveTrip({ ...t, stops: t.stops.map((x, j) => (j === i ? { ...x, photoIds: ids } : x)) })} />
          {!!s.rating && <Stars value={s.rating} size={18} />}
          {s.companions?.length ? <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>{s.companions.map((c) => <span key={c} className="chip">{c}</span>)}</div> : null}
          {s.note && <p style={{ margin: 0, lineHeight: 1.5 }}>{s.note}</p>}
        </section>
      ))}
      {tripSights.length > 0 && (
        <section className="stack">
          <h2>Imprescindibles</h2>
          {tripSights.map((s) => (
            <Link key={s.id} to={'/imprescindible/' + s.id} className="list-item">
              <span className="badge"><Icon name="landmark" size={18} /></span><b style={{ flex: 1 }}>{s.name}</b><Icon name="chev" size={18} />
            </Link>
          ))}
        </section>
      )}
      {total > 0 && (
        <section className="card stack">
          <div className="between"><h2>Gastos</h2><b>{fmtEur(total)}</b></div>
          {EXPENSE_KEYS.filter((k) => t.expenses?.[k]).map((k) => (
            <div key={k} className="between small"><span className="muted">{EXPENSE_LABEL[k]}</span><span>{fmtEur(t.expenses![k]!)}</span></div>
          ))}
          {d > 0 && <div className="between small"><span className="muted">Por día</span><span>{fmtEur(total / d)}</span></div>}
        </section>
      )}
    </div>
  );
}
