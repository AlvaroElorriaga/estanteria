import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { uid, useStore } from '../store/Store';
import { BackHeader, PhotoStrip, PlaceSearch, Sheet, Stars } from '../components/ui';
import { Icon } from '../components/Icon';
import { WorldMap } from '../components/WorldMap';
import { useMapData } from './Home';
import { countryAt, searchSites } from '../data/geo';
import type { Sight } from '../types';

export function SightEditor() {
  const { id } = useParams();
  const { geo, sights, trips, saveSight, deleteSight, withCelebration } = useStore();
  const nav = useNavigate();
  const existing = sights.find((s) => s.id === id);
  const [s, setS] = useState<Sight | null>(existing ?? null);
  const [q, setQ] = useState('');
  const [custom, setCustom] = useState(false);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const { status } = useMapData();
  if (!geo) return null;

  const blank = (patch: Partial<Sight>): Sight => ({
    id: uid(), name: '', code: '', lat: 0, lon: 0, status: 'seen', date: new Date().toISOString().slice(0, 10), createdAt: Date.now(), photoIds: [], ...patch,
  });

  // Paso 1: elegir qué sitio es
  if (!s) {
    const hits = searchSites(geo, q);
    return (
      <div className="page">
        <BackHeader title="Nuevo imprescindible" />
        <input className="input" autoFocus placeholder="Torre Eiffel, Alhambra, Petra…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar monumento" />
        {hits.map((h) => (
          <button key={h.id} className="list-item" onClick={() => setS(blank({ name: h.name, unescoId: h.id, code: h.code, lat: h.lat, lon: h.lon }))}>
            <span className="badge"><Icon name={h.cat === 'maravilla' ? 'star' : 'landmark'} size={18} /></span>
            <span className="stack" style={{ gap: 2 }}><b>{h.name}</b><span className="small muted">{geo.byCode.get(h.code)?.name} · {h.cat === 'maravilla' ? 'Maravilla del mundo' : 'Patrimonio de la Humanidad'}</span></span>
          </button>
        ))}
        {q.length >= 2 && hits.length === 0 && <span className="muted small">No está en la lista de la UNESCO. Añádelo como sitio propio.</span>}
        <button className="btn ghost" onClick={() => { setCustom(true); setS(blank({ name: q })); }}><Icon name="pin" size={18} /> Añadir un sitio propio</button>
      </div>
    );
  }

  const placed = !!s.code;
  const save = async () => {
    setBusy(true);
    await withCelebration(() => saveSight(s));
    nav('/imprescindibles', { replace: true });
  };
  const locate = () => navigator.geolocation?.getCurrentPosition(
    (p) => setS({ ...s, lat: p.coords.latitude, lon: p.coords.longitude, code: countryAt(geo, p.coords.longitude, p.coords.latitude) ?? s.code }),
    () => alert('No se pudo obtener tu ubicación.'),
  );

  return (
    <div className="page">
      <BackHeader title={existing ? s.name : custom ? 'Sitio propio' : s.name} sub={s.unescoId?.startsWith('w') ? 'Maravilla del mundo' : s.unescoId ? 'Patrimonio de la Humanidad' : undefined} />
      {(custom || (existing && !existing.unescoId)) && (
        <>
          <label className="field">Nombre<input className="input" placeholder="Salto del Nervión" value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} /></label>
          <div className="stack">
            <span className="field">Dónde está {placed && <span className="accent">· {geo.byCode.get(s.code)?.name} ({s.lat.toFixed(3)}, {s.lon.toFixed(3)})</span>}</span>
            <div className="grid2">
              <button className="btn ghost small" onClick={() => setPicking(true)}><Icon name="pin" size={18} /> En el mapa</button>
              <button className="btn ghost small" onClick={locate}><Icon name="target" size={18} /> Estoy aquí</button>
            </div>
            <PlaceSearch placeholder="O busca la ciudad más cercana" countries={false} onPick={(p) => setS({ ...s, lat: p.lat, lon: p.lon, code: p.code })} />
          </div>
        </>
      )}
      <div className="seg">
        <button className={s.status === 'seen' ? 'on' : ''} onClick={() => setS({ ...s, status: 'seen' })}>Lo he visto</button>
        <button className={s.status === 'wish' ? 'on' : ''} onClick={() => setS({ ...s, status: 'wish' })}>Pendiente</button>
      </div>
      {s.status === 'seen' && (
        <>
          <PhotoStrip ids={s.photoIds ?? []} onChange={(ids) => setS({ ...s, photoIds: ids })} />
          <div className="grid2">
            <label className="field">Fecha<input className="input" type="date" value={s.date ?? ''} onChange={(e) => setS({ ...s, date: e.target.value })} /></label>
            <label className="field">Viaje
              <select className="input" value={s.tripId ?? ''} onChange={(e) => setS({ ...s, tripId: e.target.value || undefined })}>
                <option value="">Suelto</option>
                {[...trips].sort((a, b) => b.start.localeCompare(a.start)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
          </div>
          <div className="field">Valoración<Stars value={s.rating} onChange={(n) => setS({ ...s, rating: n })} /></div>
        </>
      )}
      <label className="field">Nota<textarea className="input" value={s.note ?? ''} onChange={(e) => setS({ ...s, note: e.target.value })} /></label>
      <button className="btn primary" disabled={busy || !s.name.trim() || !placed} onClick={save}>{busy ? 'Guardando…' : 'Guardar'}</button>
      {!placed && <span className="small muted" style={{ textAlign: 'center', marginTop: -8 }}>Indica dónde está para poder guardarlo.</span>}
      {existing && <button className="btn danger" onClick={async () => { if (confirm('¿Borrar este imprescindible?')) { await deleteSight(existing.id); nav('/imprescindibles', { replace: true }); } }}>Borrar</button>}

      <Sheet open={picking} onClose={() => setPicking(false)} title="Toca dónde está">
        <WorldMap geo={geo} status={status} height="55vh" layersUI={false} pickPoint={placed ? { lat: s.lat, lon: s.lon } : null}
          onPick={(lat, lon) => setS({ ...s, lat, lon, code: countryAt(geo, lon, lat) ?? s.code })} />
        <span className="small muted">Pellizca para acercarte y toca el punto exacto.</span>
        <button className="btn primary" onClick={() => setPicking(false)} disabled={!placed}>Usar este punto</button>
      </Sheet>
    </div>
  );
}
