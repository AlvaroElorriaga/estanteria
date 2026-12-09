import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../store/Store';
import { Icon } from '../components/Icon';
import { KindSeg, KIND_COLOR, Cover } from '../components/ui';
import { GoalsSheet } from '../components/Goals';
import { goalProgress, seriesFinished, yearStats, yearsWithData } from '../lib/stats';
import { fmtRating } from '../lib/ids';
import { topFiveImage, shareOrDownload } from '../lib/share';
import type { Kind } from '../types';

const MONTHS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const WHO: Record<Kind, string> = { book: 'Autores', movie: 'Directores', series: 'Creadores' };

export function StatsPage() {
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const kind = (sp.get('tipo') as Kind) || 'book';
  const { items, goals, showToast } = useStore();
  const years = useMemo(() => yearsWithData(items), [items]);
  const [year, setYear] = useState(years[0]);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const mine = useMemo(() => items.filter((i) => i.kind === kind), [items, kind]);
  const s = useMemo(() => yearStats(mine, year), [mine, year]);
  const all = useMemo(() => yearStats(mine, 0), [mine]);
  const goal = goalProgress(goals, items, year).find((g) => g.goal.kind === kind);
  const maxM = Math.max(1, ...s.byMonth[kind]);
  const maxH = Math.max(1, ...s.ratingHist);
  const color = KIND_COLOR[kind];
  const now = new Date();
  const wrappedOpen = year < now.getFullYear() || now.getMonth() === 11;
  const top5 = s.best.filter((b, i, a) => a.findIndex((z) => z.item.id === b.item.id) === i).slice(0, 5);
  const unit = kind === 'book' ? 'libros' : kind === 'movie' ? 'películas' : 'temporadas';

  const share = async () => {
    setSharing(true);
    try { await shareOrDownload(await topFiveImage(kind, year, top5.map((b) => ({ item: b.item, rating: b.entry.rating! }))), `top-${kind}-${year}.png`); }
    catch { showToast('No se pudo crear la imagen'); }
    setSharing(false);
  };

  return (
    <div className="page">
      <div className="between">
        <h1>Estadísticas</h1>
        <button className="btn small ghost" onClick={() => nav('/logros')}><Icon name="trophy" size={18} /> Logros</button>
      </div>
      <KindSeg value={kind} onChange={(k) => setSp({ tipo: k }, { replace: true })} />
      <div className="hscroll">
        {years.map((y) => <button key={y} className={'chip' + (y === year ? ' on' : '')} onClick={() => setYear(y)}>{y}</button>)}
      </div>

      {wrappedOpen && s.count[kind] > 0 && (
        <button className="card row" style={{ border: 0, color: 'var(--text)', textAlign: 'left', background: `color-mix(in srgb, ${color} 18%, var(--surface))` }} onClick={() => nav(`/resumen/${year}/${kind}`)}>
          <Icon name="sparkle" /> <span className="stack" style={{ gap: 2 }}><b>Tu {year} en {unit === 'temporadas' ? 'series' : unit}</b><span className="small muted">Ver el resumen del año</span></span>
        </button>
      )}

      <div className="grid3">
        <div className="card stack" style={{ gap: 2, padding: 12 }}><span className="display" style={{ fontSize: 30, color }}>{s.count[kind]}</span><span className="tiny muted">{unit}</span></div>
        <div className="card stack" style={{ gap: 2, padding: 12 }}>
          <span className="display" style={{ fontSize: 30 }}>{kind === 'book' ? (s.pages / 1000 >= 1 ? (s.pages / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 }) + 'k' : s.pages) : Math.round(s.minutes / 60)}</span>
          <span className="tiny muted">{kind === 'book' ? 'páginas' : 'horas (aprox.)'}</span>
        </div>
        <div className="card stack" style={{ gap: 2, padding: 12 }}><span className="display" style={{ fontSize: 30 }}>{s.avgRating[kind] != null ? fmtRating(s.avgRating[kind]!) : '–'}</span><span className="tiny muted">nota media</span></div>
      </div>
      {kind === 'series' && <span className="small muted" style={{ marginTop: -10 }}>{seriesFinished(items, year)} series terminadas en {year}.</span>}

      <button className="card stack" style={{ border: 0, color: 'var(--text)', textAlign: 'left', gap: 8 }} onClick={() => setGoalsOpen(true)}>
        <div className="between"><b className="small">Reto {year}</b><span className="small muted">{goal ? `${goal.done} de ${goal.goal.target}` : 'Sin reto · tocar para poner uno'}</span></div>
        {goal && <div className="bar"><div style={{ width: goal.pct * 100 + '%', background: color }} /></div>}
      </button>

      <section className="card stack">
        <h2>Por meses</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 4, alignItems: 'end', height: 120 }}>
          {s.byMonth[kind].map((n, i) => (
            <div key={i} className="stack" style={{ gap: 4, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
              <span className="tiny muted">{n || ''}</span>
              <div style={{ width: '100%', height: `${(n / maxM) * 80}px`, minHeight: n ? 3 : 0, background: color, borderRadius: 3 }} />
              <span className="tiny faint">{MONTHS[i]}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card stack">
        <h2>Tus notas</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(20, minmax(0, 1fr))', gap: 2, alignItems: 'end', height: 70 }}>
          {s.ratingHist.map((n, i) => <div key={i} title={`${fmtRating((i + 1) / 4)}: ${n}`} style={{ height: `${(n / maxH) * 64}px`, minHeight: n ? 2 : 0, background: (i + 1) % 4 === 0 ? color : `color-mix(in srgb, ${color} 55%, transparent)`, borderRadius: 2 }} />)}
        </div>
        <div className="between tiny faint"><span>0,25</span><span>2,5</span><span>5</span></div>
      </section>

      {top5.length > 0 && (
        <section className="stack">
          <div className="between"><h2>Lo mejor de {year}</h2><button className="btn small ghost" disabled={sharing} onClick={share}><Icon name="share" size={16} /> {sharing ? 'Creando…' : 'Compartir'}</button></div>
          <div className="hscroll">
            {top5.map((b, n) => (
              <button key={b.item.id} className="tile" style={{ width: 96, flex: 'none' }} onClick={() => nav('/item/' + b.item.id)}>
                <Cover item={b.item} />
                <span className="r">{n + 1}. ★ {fmtRating(b.entry.rating)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="grid2">
        {s.topCreators.length > 0 && <TopList title={WHO[kind]} rows={s.topCreators} />}
        {s.topGenres.length > 0 && <TopList title="Géneros" rows={s.topGenres} />}
        {s.topWhere.length > 0 && <TopList title="Dónde" rows={s.topWhere} />}
      </div>

      <section className="card stack">
        <h2>Desde siempre</h2>
        <div className="small" style={{ lineHeight: 1.8 }}>
          {all.count[kind]} {unit}{all.rewatches ? ` (${all.rewatches} ${kind === 'book' ? 'relecturas' : 'repetidas'})` : ''}
          {kind === 'book' && all.pages ? ` · ${all.pages.toLocaleString('es-ES')} páginas` : ''}
          {kind !== 'book' && all.minutes ? ` · ${Math.round(all.minutes / 60).toLocaleString('es-ES')} horas` : ''}
          {all.avgRating[kind] != null ? ` · nota media ${fmtRating(all.avgRating[kind]!)}` : ''}
          {kind === 'book' && all.longestBook ? <><br />El más largo: {all.longestBook.title} ({all.longestBook.pages} págs.)</> : null}
          {all.firstDate ? <><br />Tu diario empieza el {new Date(all.firstDate).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}</> : null}
        </div>
      </section>

      <GoalsSheet open={goalsOpen} onClose={() => setGoalsOpen(false)} year={year} />
    </div>
  );
}

function TopList({ title, rows }: { title: string; rows: { name: string; n: number }[] }) {
  return (
    <section className="card stack" style={{ gap: 6 }}>
      <h2>{title}</h2>
      {rows.map((r) => <div key={r.name} className="between small"><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span><b>{r.n}</b></div>)}
    </section>
  );
}
