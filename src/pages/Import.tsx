import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/Store';
import { Icon } from '../components/Icon';
import { BackHeader } from '../components/ui';
import { letterboxdFiles, mergeImport, parseGoodreads, parseLetterboxd, type ImportResult } from '../lib/importers';

type Src = 'goodreads' | 'letterboxd';

export function Import() {
  const nav = useNavigate();
  const { items, saveItems, startEnrich, settings } = useStore();
  const [res, setRes] = useState<{ src: Src; r: ImportResult } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [done, setDone] = useState('');
  const [shelvesAsGenre, setShelvesAsGenre] = useState(true);

  const read = async (src: Src, files: FileList | null) => {
    setErr(''); setRes(null); setDone('');
    if (!files?.length) return;
    try {
      if (src === 'goodreads') {
        setRes({ src, r: parseGoodreads(await files[0].text()) });
      } else {
        let texts: Record<string, string> = {};
        for (const f of Array.from(files)) {
          if (f.name.toLowerCase().endsWith('.zip')) texts = { ...texts, ...letterboxdFiles(new Uint8Array(await f.arrayBuffer())) };
          else texts[f.name.toLowerCase()] = await f.text();
        }
        setRes({ src, r: parseLetterboxd(texts) });
      }
    } catch (e) { setErr((e as Error).message); }
  };

  const go = async () => {
    if (!res) return;
    let incoming = res.r.items;
    if (res.src === 'goodreads' && shelvesAsGenre) incoming = incoming.map((i) => (i.tags?.length ? { ...i, genres: [i.tags[0]] } : i));
    const m = mergeImport(items, incoming);
    setBusy(`Guardando 0 de ${m.toSave.length}…`);
    try {
      await saveItems(m.toSave, (n) => setBusy(`Guardando ${n} de ${m.toSave.length}…`));
      setDone(`${m.added} nuevos, ${m.updated} actualizados${m.unchanged ? `, ${m.unchanged} ya estaban igual` : ''}.`);
      setRes(null);
      setTimeout(startEnrich, 1500);
    } catch (e) { setErr('No se pudo guardar: ' + (e as Error).message); }
    setBusy('');
  };

  return (
    <div className="page">
      <BackHeader title="Importar" />
      <p className="muted small" style={{ margin: 0 }}>
        Puedes importar las veces que quieras: lo que ya tengas no se duplica, solo se añaden las lecturas y visionados nuevos. Nada de lo que hayas cambiado aquí se pisa.
      </p>

      <div className="card stack">
        <div className="row"><span className="badge" style={{ color: 'var(--book)' }}><Icon name="shelf" /></span><div className="stack" style={{ gap: 2 }}><b>Goodreads</b><span className="small muted">El archivo goodreads_library_export.csv</span></div></div>
        <label className="btn ghost" style={{ cursor: 'pointer' }}>
          <Icon name="upload" size={18} /> Elegir el .csv
          <input type="file" accept=".csv,text/csv" hidden onChange={(e) => { read('goodreads', e.target.files); e.target.value = ''; }} />
        </label>
        <details className="small muted">
          <summary>Cómo conseguirlo</summary>
          <ol style={{ paddingLeft: 18, lineHeight: 1.6 }}>
            <li>En Safari, entra en goodreads.com (si te abre la app, pulsa «aA» › «Solicitar sitio web de escritorio»).</li>
            <li>My Books › en la izquierda, Tools › Import and export.</li>
            <li>Pulsa Export Library y espera a que salga el enlace con la fecha.</li>
            <li>Descárgalo y elígelo aquí. No lo abras con Excel antes.</li>
          </ol>
        </details>
      </div>

      <div className="card stack">
        <div className="row"><span className="badge" style={{ color: 'var(--movie)' }}><Icon name="list" /></span><div className="stack" style={{ gap: 2 }}><b>Letterboxd</b><span className="small muted">El .zip que descarga Letterboxd (o sus CSV)</span></div></div>
        <label className="btn ghost" style={{ cursor: 'pointer' }}>
          <Icon name="upload" size={18} /> Elegir el .zip
          <input type="file" accept=".zip,.csv,application/zip" multiple hidden onChange={(e) => { read('letterboxd', e.target.files); e.target.value = ''; }} />
        </label>
        <details className="small muted">
          <summary>Cómo conseguirlo</summary>
          <ol style={{ paddingLeft: 18, lineHeight: 1.6 }}>
            <li>Entra en letterboxd.com › tu foto › Settings › pestaña Data.</li>
            <li>Pulsa Export your data. Se descarga un .zip.</li>
            <li>Elígelo aquí tal cual, sin descomprimir.</li>
          </ol>
        </details>
        {!settings.tmdbKey && <span className="tiny faint">Los pósters de las películas llegan cuando pongas la clave de TMDB en Ajustes.</span>}
      </div>

      {err && <div className="card small" style={{ color: 'var(--danger)' }}>{err}</div>}
      {res && (
        <div className="card stack">
          <b>He encontrado:</b>
          <ul style={{ margin: 0, paddingLeft: 18 }} className="small">{res.r.summary.map((s) => <li key={s}>{s}</li>)}</ul>
          {res.src === 'goodreads' && res.r.items.some((i) => i.tags?.length) && (
            <label className="row small" style={{ justifyContent: 'space-between' }}>
              Usar tus estanterías de Goodreads como género
              <input type="checkbox" className="switch" checked={shelvesAsGenre} onChange={(e) => setShelvesAsGenre(e.target.checked)} />
            </label>
          )}
          <button className="btn primary" disabled={!!busy} onClick={go}>{busy || 'Importar'}</button>
        </div>
      )}
      {done && (
        <div className="card stack">
          <b>Hecho: {done}</b>
          <span className="small muted">Ahora busco las portadas en segundo plano; puedes seguir usando la app.</span>
          <button className="btn primary" onClick={() => nav('/')}>Ver mi estantería</button>
        </div>
      )}
    </div>
  );
}
