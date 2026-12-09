import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { uid, useStore } from '../store/Store';
import { BackHeader, PhotoStrip, PlaceSearch, Stars, TagInput } from '../components/ui';
import { Icon } from '../components/Icon';
import { EXPENSE_KEYS, EXPENSE_LABEL, type Stop, type Trip } from '../types';

export function TripEditor() {
  const { id } = useParams();
  const { trips, geo, saveTrip, deleteTrip, deletePhoto, withCelebration } = useStore();
  const nav = useNavigate();
  const existing = trips.find((t) => t.id === id);
  const [t, setT] = useState<Trip>(() => existing ?? { id: uid(), name: '', start: '', end: '', stops: [], createdAt: Date.now() });
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const companions = useMemo(() => [...new Set(trips.flatMap((x) => x.stops.flatMap((s) => s.companions ?? [])))], [trips]);
  if (!geo) return null;

  const setStop = (sid: string, patch: Partial<Stop>) => setT({ ...t, stops: t.stops.map((s) => (s.id === sid ? { ...s, ...patch } : s)) });
  const autoName = () => {
    const names = [...new Set(t.stops.map((s) => geo.byCode.get(s.code)?.name))].filter(Boolean);
    const y = t.start ? ' ' + t.start.slice(0, 4) : '';
    return (names.length > 2 ? names.slice(0, 2).join(', ') + ' y más' : names.join(' y ')) + y || 'Viaje';
  };
  const save = async () => {
    setBusy(true);
    const out = { ...t, name: t.name.trim() || autoName(), end: t.end || t.start };
    await withCelebration(() => saveTrip(out));
    nav('/viaje/' + out.id, { replace: true });
  };
  const remove = async () => {
    if (!confirm('¿Borrar este viaje y sus fotos?')) return;
    await deleteTrip(t.id);
    t.stops.flatMap((s) => s.photoIds ?? []).forEach((p) => deletePhoto(p));
    nav('/viajes', { replace: true });
  };

  return (
    <div className="page">
      <BackHeader title={existing ? 'Editar viaje' : 'Nuevo viaje'} />
      <label className="field">Nombre<input className="input" placeholder={autoName()} value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} /></label>
      <div className="grid2">
        <label className="field">Desde<input className="input" type="date" value={t.start} onChange={(e) => setT({ ...t, start: e.target.value, end: t.end && t.end < e.target.value ? e.target.value : t.end })} /></label>
        <label className="field">Hasta<input className="input" type="date" value={t.end} min={t.start} onChange={(e) => setT({ ...t, end: e.target.value })} /></label>
      </div>

      <section className="stack">
        <h2>Paradas</h2>
        {t.stops.map((s, i) => (
          <div key={s.id} className="card stack" style={{ padding: 12 }}>
            <div className="between">
              <button style={{ border: 0, background: 'none', textAlign: 'left', padding: 0, flex: 1 }} onClick={() => setOpen(open === s.id ? null : s.id)}>
                <b>{i + 1}. {s.name}</b><br /><span className="small muted">{geo.byCode.get(s.code)?.name} · {(s.photoIds ?? []).length} fotos</span>
              </button>
              <button className="iconbtn" aria-label={'Quitar ' + s.name} onClick={() => setT({ ...t, stops: t.stops.filter((x) => x.id !== s.id) })}><Icon name="trash" size={18} /></button>
            </div>
            {open === s.id && (
              <div className="stack" style={{ gap: 14 }}>
                <PhotoStrip ids={s.photoIds ?? []} onChange={(ids) => setStop(s.id, { photoIds: ids })} />
                <div className="field">Valoración<Stars value={s.rating} onChange={(n) => setStop(s.id, { rating: n })} /></div>
                <label className="field">Días (opcional)<input className="input" type="number" inputMode="numeric" min={0} value={s.days ?? ''} onChange={(e) => setStop(s.id, { days: e.target.value ? +e.target.value : undefined })} /></label>
                <div className="field">Con quién<TagInput value={s.companions ?? []} onChange={(v) => setStop(s.id, { companions: v })} suggestions={companions} /></div>
                <label className="field">Nota<textarea className="input" placeholder="Lo que no quieres olvidar" value={s.note ?? ''} onChange={(e) => setStop(s.id, { note: e.target.value })} /></label>
              </div>
            )}
          </div>
        ))}
        <PlaceSearch placeholder="Añadir ciudad, isla o país" manual onPick={(p) => {
          const st: Stop = { id: uid(), name: p.name, code: p.code, lat: p.lat, lon: p.lon, photoIds: [] };
          setT({ ...t, stops: [...t.stops, st] });
          setOpen(st.id);
        }} />
      </section>

      <section className="stack">
        <h2>Gastos <span className="small muted" style={{ fontWeight: 600 }}>(opcional, en €)</span></h2>
        <div className="grid2">
          {EXPENSE_KEYS.map((k) => (
            <label key={k} className="field">{EXPENSE_LABEL[k]}
              <input className="input" type="number" inputMode="decimal" min={0} placeholder="0" value={t.expenses?.[k] ?? ''}
                onChange={(e) => setT({ ...t, expenses: { ...t.expenses, [k]: e.target.value ? +e.target.value : undefined } })} />
            </label>
          ))}
        </div>
      </section>

      <button className="btn primary" disabled={busy || t.stops.length === 0} onClick={save}>{busy ? 'Guardando…' : 'Guardar viaje'}</button>
      {t.stops.length === 0 && <span className="small muted" style={{ textAlign: 'center', marginTop: -8 }}>Añade al menos una parada.</span>}
      {existing && <button className="btn danger" onClick={remove}>Borrar viaje</button>}
    </div>
  );
}
