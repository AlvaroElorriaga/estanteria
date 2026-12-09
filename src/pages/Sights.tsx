import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store/Store';
import { Icon } from '../components/Icon';
import { Thumb } from '../components/ui';
import { shortDate } from '../lib/stats';

export function Sights() {
  const { geo, stats } = useStore();
  const [tab, setTab] = useState<'seen' | 'wish'>('seen');
  if (!geo || !stats) return null;
  const list = (tab === 'seen' ? stats.sightsSeen : stats.sightsWish).slice().sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.createdAt - a.createdAt);
  return (
    <div className="page">
      <div className="between"><h1>Imprescindibles</h1><Link to="/imprescindible/nuevo" className="btn primary small"><Icon name="plus" size={18} /> Añadir</Link></div>
      <div className="grid2">
        <div className="stat"><b>{stats.unescoSeen} <span className="muted" style={{ fontSize: 15 }}>de {stats.unescoTotal.toLocaleString('es-ES')}</span></b><span>Patrimonios de la Humanidad</span></div>
        <div className="stat"><b>{stats.wondersSeen} <span className="muted" style={{ fontSize: 15 }}>de 7</span></b><span>maravillas del mundo</span></div>
      </div>
      <div className="seg">
        <button className={tab === 'seen' ? 'on' : ''} onClick={() => setTab('seen')}>Vistos {stats.sightsSeen.length}</button>
        <button className={tab === 'wish' ? 'on' : ''} onClick={() => setTab('wish')}>Pendientes {stats.sightsWish.length}</button>
      </div>
      {list.length === 0 && (
        <div className="empty">{tab === 'seen' ? 'Guarda la Torre Eiffel, el Salto del Nervión… lo que no quieras olvidar.' : 'Los sitios que quieras ver aparecerán aquí. Abre un país de tus deseos para ver sugerencias.'}</div>
      )}
      {list.map((s) => (
        <Link key={s.id} to={'/imprescindible/' + s.id} className="list-item">
          <span className="badge" style={{ width: 52, height: 52 }}>{s.photoIds?.[0] ? <Thumb id={s.photoIds[0]} /> : <Icon name={s.unescoId?.startsWith('w') ? 'star' : 'landmark'} size={20} />}</span>
          <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
            <b>{s.name}</b>
            <span className="small muted">{geo.byCode.get(s.code)?.name}{s.date ? ' · ' + shortDate(s.date) : ''}{s.unescoId?.startsWith('u') ? ' · UNESCO' : ''}</span>
          </span>
          <Icon name="chev" size={18} />
        </Link>
      ))}
    </div>
  );
}
