import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { uid, useStore } from '../store/Store';
import { BackHeader } from '../components/ui';
import { Icon } from '../components/Icon';
import { readExif, type ReadPhoto } from '../lib/photos';
import { countryAt, km, nearestCity } from '../data/geo';
import { shortDate } from '../lib/stats';
import type { Stop, Trip } from '../types';

interface DraftStop { key: string; name: string; code: string; lat: number; lon: number; photos: ReadPhoto[] }
interface Draft { id: string; on: boolean; name: string; start: string; end: string; stops: DraftStop[] }

const pickSpread = <T,>(a: T[], n: number) => (a.length <= n ? a : Array.from({ length: n }, (_, i) => a[Math.round((i * (a.length - 1)) / (n - 1))]));

function Preview({ file }: { file: File }) {
  const [url, setUrl] = useState('');
  useEffect(() => { const u = URL.createObjectURL(file); setUrl(u); return () => URL.revokeObjectURL(u); }, [file]);
  return url ? <img src={url} alt="" /> : null;
}

export function FromPhotos() {
  const { geo, settings, saveTrip, addPhoto, withCelebration } = useStore();
  const nav = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState<[number, number] | null>(null);
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [noGps, setNoGps] = useState(0);
  const [atHome, setAtHome] = useState(0);
  const [saving, setSaving] = useState<string | null>(null);

  const analyse = async (files: FileList | null) => {
    if (!files?.length || !geo) return;
    const list = [...files];
    setReading([0, list.length]);
    const read: ReadPhoto[] = [];
    for (let i = 0; i < list.length; i++) { read.push(await readExif(list[i])); setReading([i + 1, list.length]); }
    const located = read.filter((p) => p.lat !== undefined && p.lon !== undefined && p.takenAt);
    setNoGps(read.length - located.length);
    const homes = [settings.home, ...(settings.otherHomes ?? [])];
    const away = located.filter((p) => homes.every((h) => km(h.lat, h.lon, p.lat!, p.lon!) > 40));
    setAtHome(located.length - away.length);
    away.sort((a, b) => a.takenAt!.localeCompare(b.takenAt!));
    const groups: ReadPhoto[][] = [];
    for (const p of away) {
      const g = groups[groups.length - 1];
      const prev = g?.[g.length - 1];
      if (prev && (+new Date(p.takenAt!) - +new Date(prev.takenAt!)) / 86400000 <= 4) g.push(p);
      else groups.push([p]);
    }
    setDrafts(groups.map((g) => {
      const stops: DraftStop[] = [];
      for (const p of g) {
        const near = nearestCity(geo, p.lat!, p.lon!);
        const code = countryAt(geo, p.lon!, p.lat!) ?? near?.row[1] ?? '';
        const name = near && near.km < 60 ? near.row[0] : geo.byCode.get(code)?.name ?? 'Sitio';
        const key = name + '|' + code;
        let s = stops.find((x) => x.key === key);
        if (!s) stops.push((s = { key, name, code, lat: near && near.km < 60 ? near.row[2] : p.lat!, lon: near && near.km < 60 ? near.row[3] : p.lon!, photos: [] }));
        s.photos.push(p);
      }
      const start = g[0].takenAt!.slice(0, 10), end = g[g.length - 1].takenAt!.slice(0, 10);
      const names = [...new Set(stops.map((s) => geo.byCode.get(s.code)?.name).filter(Boolean))];
      return { id: uid(), on: true, start, end, stops, name: (names.length > 2 ? names.slice(0, 2).join(', ') + ' y más' : names.join(' y ')) + ' ' + start.slice(0, 4) };
    }).reverse());
    setReading(null);
  };

  const chosen = useMemo(() => drafts?.filter((d) => d.on) ?? [], [drafts]);
  const save = async () => {
    await withCelebration(async () => {
      for (const [i, d] of chosen.entries()) {
        setSaving(`Guardando ${i + 1} de ${chosen.length}: ${d.name}`);
        const stops: Stop[] = [];
        for (const s of d.stops) {
          const ids: string[] = [];
          for (const p of pickSpread(s.photos, 3)) ids.push(await addPhoto(p));
          stops.push({ id: uid(), name: s.name, code: s.code, lat: s.lat, lon: s.lon, photoIds: ids });
        }
        const trip: Trip = { id: d.id, name: d.name, start: d.start, end: d.end, stops, createdAt: Date.now() };
        await saveTrip(trip);
      }
    });
    nav('/viajes', { replace: true });
  };

  return (
    <div className="page">
      <BackHeader title="Crear desde mis fotos" />
      {!drafts && !reading && (
        <div className="card stack">
          <span>Elige fotos de tus viajes (pueden ser muchas). La app lee <b>dónde y cuándo</b> se hicieron y te propone los viajes, con hasta 3 fotos por ciudad.</span>
          <div className="card stack" style={{ background: 'var(--surface2)' }}>
            <b className="row"><Icon name="pin" size={18} /> Importante en iPhone y iPad</b>
            <span className="small">En el selector de fotos, toca <b>Opciones</b> (arriba) y activa <b>Ubicación</b>. Si no, el iPhone borra el lugar de la foto antes de dárnosla.</span>
          </div>
          <button className="btn primary" onClick={() => input.current?.click()}><Icon name="photo" size={20} /> Elegir fotos</button>
        </div>
      )}
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { analyse(e.target.files); e.target.value = ''; }} />
      {reading && <div className="card">Leyendo fotos… {reading[0]} de {reading[1]}</div>}
      {drafts && !saving && (
        <>
          {noGps > 0 && (
            <div className="card small" style={{ borderLeft: 0, background: 'var(--surface2)' }}>
              {noGps} {noGps === 1 ? 'foto no tenía' : 'fotos no tenían'} ubicación. Si eran de viaje, vuelve a elegirlas activando <b>Opciones › Ubicación</b>.
            </div>
          )}
          {atHome > 0 && <span className="small muted">{atHome === 1 ? '1 foto hecha' : atHome + ' fotos hechas'} cerca de tus casas no se han tenido en cuenta.</span>}
          {drafts.length === 0 && <div className="empty">No hay fotos con ubicación fuera de casa.</div>}
          {drafts.map((d) => (
            <div key={d.id} className="card stack" style={{ opacity: d.on ? 1 : 0.5 }}>
              <div className="between">
                <input className="input" value={d.name} aria-label="Nombre del viaje" onChange={(e) => setDrafts(drafts.map((x) => (x.id === d.id ? { ...x, name: e.target.value } : x)))} />
                <input type="checkbox" className="switch" aria-label="Incluir este viaje" checked={d.on} onChange={(e) => setDrafts(drafts.map((x) => (x.id === d.id ? { ...x, on: e.target.checked } : x)))} />
              </div>
              <span className="small muted">{shortDate(d.start)} – {shortDate(d.end)}</span>
              {d.stops.map((s) => (
                <div key={s.key} className="stack" style={{ gap: 6 }}>
                  <span><b>{s.name}</b> <span className="small muted">· {geo?.byCode.get(s.code)?.name} · {s.photos.length} fotos</span></span>
                  <div className="photos">{pickSpread(s.photos, 3).map((p, i) => <div className="photo" key={i}><Preview file={p.file} /></div>)}</div>
                </div>
              ))}
            </div>
          ))}
          {drafts.length > 0 && <button className="btn primary" disabled={!chosen.length} onClick={save}>Guardar {chosen.length} {chosen.length === 1 ? 'viaje' : 'viajes'}</button>}
          <button className="btn ghost" onClick={() => input.current?.click()}>Elegir otras fotos</button>
        </>
      )}
      {saving && <div className="card">{saving}…</div>}
    </div>
  );
}
