import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/Store';
import { Icon } from '../components/Icon';
import { BackHeader } from '../components/ui';
import { searchMovies } from '../lib/catalog';
import { mergeImport } from '../lib/importers';

export function SettingsPage() {
  const nav = useNavigate();
  const { settings, saveSettings, user, demo, logout, items, goals, saveItems, saveGoal, startEnrich, enrich } = useStore();
  const [key, setKey] = useState(settings.tmdbKey ?? '');
  const [keyMsg, setKeyMsg] = useState('');
  const [msg, setMsg] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const missing = items.filter((i) => !i.cover && (i.kind === 'book' || settings.tmdbKey)).length;

  const testKey = async () => {
    setKeyMsg('Probando…');
    try {
      await searchMovies(key.trim(), 'Amélie');
      await saveSettings({ tmdbKey: key.trim() });
      setKeyMsg('Clave guardada y funcionando.');
      setTimeout(startEnrich, 800);
    } catch (e) { setKeyMsg((e as Error).message); }
  };

  const exportAll = () => {
    const data = { app: 'estanteria', version: 1, exportedAt: new Date().toISOString(), items, goals, settings: { ...settings, tmdbKey: undefined } };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = `estanteria-copia-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setMsg(`Copia descargada: ${items.length} cosas en tu estantería.`);
  };
  const importAll = async (f?: File) => {
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (d.app !== 'estanteria') throw new Error('no es una copia de Estantería');
      const m = mergeImport(items, d.items ?? []);
      await saveItems(m.toSave);
      for (const g of d.goals ?? []) await saveGoal(g);
      setMsg(`Copia restaurada: ${m.added} nuevos y ${m.updated} actualizados.`);
    } catch (e) { setMsg('No se pudo leer la copia: ' + (e as Error).message); }
  };

  return (
    <div className="page">
      <BackHeader title="Ajustes" />
      {demo && <div className="card small muted">Modo prueba: todo se guarda solo en este dispositivo.</div>}

      <section className="card stack">
        <b>Tema</b>
        <div className="seg">
          <button className={settings.theme === 'dark' ? 'on' : ''} onClick={() => saveSettings({ theme: 'dark' })}>Oscuro</button>
          <button className={settings.theme === 'light' ? 'on' : ''} onClick={() => saveSettings({ theme: 'light' })}>Claro</button>
        </div>
      </section>

      <section className="card stack">
        <b>Clave de TMDB</b>
        <span className="small muted">Sirve para buscar películas y series y traer sus pósters. Es gratis.</span>
        <input className="input" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Pega aquí la clave (API Key o token de lectura)" autoComplete="off" spellCheck={false} />
        <button className="btn ghost" disabled={!key.trim()} onClick={testKey}>Probar y guardar</button>
        {keyMsg && <span className="small" style={{ color: keyMsg.includes('funcionando') ? 'var(--accent)' : 'var(--danger)' }}>{keyMsg}</span>}
        <details className="small muted">
          <summary>Cómo conseguirla</summary>
          <ol style={{ paddingLeft: 18, lineHeight: 1.6 }}>
            <li>Crea una cuenta gratis en themoviedb.org y confirma el email.</li>
            <li>Ve a tu avatar › Ajustes › API (themoviedb.org/settings/api).</li>
            <li>Pide una clave de tipo «Developer» / uso personal. Como web pon alvaroelorriaga.github.io/estanteria.</li>
            <li>Copia la «API Key» (la corta) y pégala aquí.</li>
          </ol>
        </details>
      </section>

      <section className="card stack">
        <b>Portadas</b>
        <span className="small muted">{enrich.running ? `Buscando… ${enrich.done} de ${enrich.total}` : missing ? `${missing} sin portada.` : 'Todo tiene portada.'}</span>
        {missing > 0 && !enrich.running && <button className="btn ghost" onClick={() => startEnrich(true)}><Icon name="refresh" size={18} /> Volver a buscar las que faltan</button>}
        <span className="tiny faint">Si alguna sigue sin salir o es la equivocada, en su ficha pulsa «Cambiar portada» y elige otra.</span>
      </section>

      <section className="card stack">
        <b>Tus datos</b>
        <button className="btn ghost" onClick={() => nav('/importar')}><Icon name="upload" size={18} /> Importar de Goodreads o Letterboxd</button>
        <button className="btn ghost" onClick={exportAll}><Icon name="download" size={18} /> Descargar copia de seguridad</button>
        <button className="btn ghost" onClick={() => file.current?.click()}><Icon name="upload" size={18} /> Restaurar una copia</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { importAll(e.target.files?.[0]); e.target.value = ''; }} />
        {msg && <span className="small muted">{msg}</span>}
      </section>

      {!demo && user && (
        <section className="card stack">
          <span className="small muted">Has entrado como {user.email}</span>
          <button className="btn danger" onClick={logout}>Cerrar sesión</button>
        </section>
      )}
      <span className="tiny faint" style={{ textAlign: 'center' }}>Datos de películas y series: TMDB. Este producto usa la API de TMDB pero no está avalado ni certificado por TMDB. Libros: Google Books y Open Library.</span>
    </div>
  );
}
