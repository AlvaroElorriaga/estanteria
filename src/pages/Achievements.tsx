import { useState } from 'react';
import { useStore } from '../store/Store';
import { Icon } from '../components/Icon';
import { BackHeader, Sheet } from '../components/ui';
import { uid } from '../lib/ids';
import type { CustomAchievement, Kind } from '../types';

export function Achievements() {
  const { achievements, settings, saveSettings } = useStore();
  const [showHidden, setShowHidden] = useState(false);
  const [edit, setEdit] = useState<CustomAchievement | null>(null);
  const list = achievements.filter((a) => showHidden || !a.hidden);
  const done = achievements.filter((a) => a.done && !a.hidden).length;
  const toggleHide = (id: string) => {
    const h = settings.hiddenAchievements.includes(id) ? settings.hiddenAchievements.filter((x) => x !== id) : [...settings.hiddenAchievements, id];
    saveSettings({ hiddenAchievements: h });
  };
  const saveCustom = (c: CustomAchievement) => {
    const others = settings.customAchievements.filter((x) => x.id !== c.id);
    saveSettings({ customAchievements: [...others, c] });
    setEdit(null);
  };
  const delCustom = (id: string) => { saveSettings({ customAchievements: settings.customAchievements.filter((x) => x.id !== id) }); setEdit(null); };

  return (
    <div className="page">
      <BackHeader title="Logros" sub={`${done} conseguidos`} right={<button className="btn small primary" onClick={() => setEdit({ id: uid(), title: '', kind: 'book', count: 10, year: new Date().getFullYear() })}><Icon name="plus" size={16} /> Mío</button>} />
      <label className="row small muted" style={{ justifyContent: 'space-between' }}>Enseñar los ocultos<input type="checkbox" className="switch" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} /></label>
      <div className="stack">
        {list.map((a) => (
          <div key={a.id} className="list-item" style={{ opacity: a.hidden ? 0.5 : 1 }}>
            <span className="badge" style={a.done ? { background: 'var(--accent)', color: 'var(--accent-ink)' } : undefined}><Icon name={a.done ? 'trophy' : 'target'} size={20} /></span>
            <span className="stack" style={{ gap: 4, flex: 1, minWidth: 0 }}>
              <b>{a.title}</b>
              <span className="small muted">{a.desc}</span>
              {!a.done && <div className="bar"><div style={{ width: a.progress * 100 + '%' }} /></div>}
            </span>
            {a.custom
              ? <button className="iconbtn" aria-label="Editar" onClick={() => setEdit(settings.customAchievements.find((c) => c.id === a.id)!)}><Icon name="edit" size={16} /></button>
              : <button className="iconbtn" aria-label={a.hidden ? 'Mostrar' : 'Ocultar'} onClick={() => toggleHide(a.id)}><Icon name={a.hidden ? 'eye' : 'eyeoff'} size={16} /></button>}
          </div>
        ))}
      </div>
      <CustomSheet value={edit} onClose={() => setEdit(null)} onSave={saveCustom} onDelete={edit && settings.customAchievements.some((c) => c.id === edit.id) ? () => delCustom(edit.id) : undefined} />
    </div>
  );
}

function CustomSheet({ value, onClose, onSave, onDelete }: { value: CustomAchievement | null; onClose: () => void; onSave: (c: CustomAchievement) => void; onDelete?: () => void }) {
  const [c, setC] = useState<CustomAchievement | null>(value);
  const [last, setLast] = useState(value);
  if (value !== last) { setLast(value); setC(value); }
  if (!c) return null;
  return (
    <Sheet open onClose={onClose} title="Mi logro">
      <label className="field">Nombre<input className="input" value={c.title} placeholder="Ej.: Verano de clásicos" onChange={(e) => setC({ ...c, title: e.target.value })} /></label>
      <div className="grid2">
        <label className="field">De qué
          <select className="input" value={c.kind} onChange={(e) => setC({ ...c, kind: e.target.value as Kind | 'any' })}>
            <option value="book">Libros</option><option value="movie">Películas</option><option value="series">Temporadas</option><option value="any">Cualquier cosa</option>
          </select>
        </label>
        <label className="field">Cuántos<input className="input" inputMode="numeric" value={c.count} onChange={(e) => setC({ ...c, count: parseInt(e.target.value, 10) || 0 })} /></label>
      </div>
      <div className="grid2">
        <label className="field">Año (vacío = siempre)<input className="input" inputMode="numeric" value={c.year ?? ''} onChange={(e) => setC({ ...c, year: parseInt(e.target.value, 10) || undefined })} /></label>
        <label className="field">Con la etiqueta (opcional)<input className="input" value={c.tag ?? ''} onChange={(e) => setC({ ...c, tag: e.target.value.trim() || undefined })} /></label>
      </div>
      <button className="btn primary" disabled={!c.title.trim() || c.count < 1} onClick={() => onSave({ ...c, title: c.title.trim() })}>Guardar</button>
      {onDelete && <button className="btn danger" onClick={onDelete}>Borrar</button>}
    </Sheet>
  );
}
