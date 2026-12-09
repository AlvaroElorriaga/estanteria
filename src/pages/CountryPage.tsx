import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { uid, useStore } from '../store/Store';
import { BackHeader, PhotoStrip, Stars, Thumb } from '../components/ui';
import { Icon } from '../components/Icon';
import { monthYear } from '../lib/stats';
import type { UnescoSite } from '../types';

export function CountryPage() {
  const { code = '' } = useParams();
  const { geo, stats, marks, trips, sights, setMark, saveSight, saveTrip, withCelebration } = useStore();
  const [allSites, setAllSites] = useState(false);
  if (!geo || !stats) return null;
  const c = geo.byCode.get(code);
  if (!c) return <div className="page"><BackHeader title="País no encontrado" /></div>;
  const info = stats.byCountry.get(code);
  const mark = marks.find((m) => m.id === code);
  const fromTrips = !!info?.tripIds.length || stats.sightsSeen.some((s) => s.code === code);
  const current = stats.visitedAll.has(code) ? 'visited' : mark?.status ?? null;
  const cover = mark?.coverPhotoId ?? info?.photoIds[0];
  const mySights = sights.filter((s) => s.code === code);
  const savedIds = new Set(mySights.map((s) => s.unescoId));
  const suggestions = geo.sites.filter((s) => s.code === code && !savedIds.has(s.id));

  const choose = (st: 'visited' | 'layover' | 'wish' | null) =>
    withCelebration(() => setMark(code, st === current ? null : st));
  const addSite = (s: UnescoSite, status: 'seen' | 'wish') =>
    withCelebration(() => saveSight({ id: uid(), name: s.name, unescoId: s.id, code: s.code, lat: s.lat, lon: s.lon, status, createdAt: Date.now(), photoIds: [] }));

  return (
    <div className="page">
      {cover && (
        <div className="photo" style={{ aspectRatio: '16 / 9', margin: '-4px 0 0' }}><Thumb id={cover} /></div>
      )}
      <BackHeader title={c.name} sub={<>{c.cont}{!c.counted && ' · territorio'}{info?.firstDate ? ' · desde ' + monthYear(info.firstDate) : ''}</>} />
      {!c.counted && (
        <span className="small muted">No está entre los 195 países de la ONU, así que no suma al %. Sí cuenta en tus territorios y en el mapa.</span>
      )}
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        {([['visited', 'Visitado', 'check'], ['layover', 'Solo escala', 'plane'], ['wish', 'Deseo', 'heart']] as const).map(([k, l, ic]) => (
          <button key={k} className={'chip' + (current === k ? (k === 'wish' ? ' wish' : ' on') : '')} disabled={fromTrips && k !== 'visited'}
            onClick={() => (fromTrips ? undefined : choose(k))}>
            <Icon name={ic} size={16} /> {l}
          </button>
        ))}
      </div>
      {fromTrips && <span className="small muted" style={{ marginTop: -8 }}>Cuenta como visitado porque tiene viajes o imprescindibles.</span>}

      {info && info.cities.length > 0 && (
        <section className="stack">
          <h2>Ciudades</h2>
          {info.cities.map((ci) => {
            const t = trips.find((x) => x.id === ci.tripId)!;
            return (
              <div key={ci.stopId} className="card stack">
                <div className="between">
                  <div className="stack" style={{ gap: 2 }}><b>{ci.name}</b><Link to={'/viaje/' + t.id} className="small">{t.name}</Link></div>
                  {!!ci.rating && <Stars value={ci.rating} size={14} />}
                </div>
                <PhotoStrip ids={ci.photoIds} onChange={(ids) => saveTrip({ ...t, stops: t.stops.map((s) => (s.id === ci.stopId ? { ...s, photoIds: ids } : s)) })} />
              </div>
            );
          })}
        </section>
      )}
      {!info?.cities.length && current === 'visited' && (
        <Link to="/viaje/nuevo" className="card row" style={{ color: 'var(--text)' }}><Icon name="plus" /> <span>Añade un viaje para guardar ciudades y fotos de {c.name}</span></Link>
      )}

      {mySights.length > 0 && (
        <section className="stack">
          <h2>Imprescindibles</h2>
          {mySights.map((s) => (
            <Link key={s.id} to={'/imprescindible/' + s.id} className="list-item">
              <span className="badge" style={s.status === 'wish' ? { color: 'var(--wish)' } : undefined}><Icon name="landmark" size={18} /></span>
              <span className="stack" style={{ gap: 2, flex: 1 }}><b>{s.name}</b><span className="small muted">{s.status === 'seen' ? 'Visto' : 'Pendiente'}</span></span>
              <Icon name="chev" size={18} />
            </Link>
          ))}
        </section>
      )}

      {suggestions.length > 0 && (
        <section className="stack">
          <h2>{current === 'wish' || current === null ? 'Qué ver en ' + c.name : 'Patrimonio de ' + c.name}</h2>
          {(allSites ? suggestions : suggestions.slice(0, 6)).map((s) => (
            <div key={s.id} className="list-item">
              <span className="badge"><Icon name={s.cat === 'maravilla' ? 'star' : 'landmark'} size={18} /></span>
              <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}><b>{s.name}</b><span className="small muted">{s.cat === 'maravilla' ? 'Maravilla del mundo' : 'Patrimonio de la Humanidad'}</span></span>
              <button className="iconbtn" aria-label={'Guardar ' + s.name + ' como pendiente'} style={{ color: 'var(--wish)' }} onClick={() => addSite(s, 'wish')}><Icon name="heart" size={18} /></button>
              <button className="iconbtn" aria-label={'Marcar ' + s.name + ' como visto'} style={{ color: 'var(--accent)' }} onClick={() => addSite(s, 'seen')}><Icon name="check" size={18} /></button>
            </div>
          ))}
          {suggestions.length > 6 && !allSites && <button className="btn ghost small" onClick={() => setAllSites(true)}>Ver los {suggestions.length}</button>}
        </section>
      )}
    </div>
  );
}
