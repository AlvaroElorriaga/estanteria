import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store/Store';
import { Icon } from '../components/Icon';
import { Cover } from '../components/ui';
import { yearStats } from '../lib/stats';
import { fmtRating } from '../lib/ids';
import { shareOrDownload, yearImage } from '../lib/share';
import type { Kind } from '../types';

const ACC: Record<Kind, string> = { book: '#5BC0BE', movie: '#F2B544', series: '#A68CF2' };
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function Wrapped() {
  const { year: ys, kind: ks } = useParams();
  const year = parseInt(ys!, 10);
  const kind = ks as Kind;
  const nav = useNavigate();
  const { items, showToast } = useStore();
  const mine = useMemo(() => items.filter((i) => i.kind === kind), [items, kind]);
  const s = useMemo(() => yearStats(mine, year), [mine, year]);
  const prev = useMemo(() => yearStats(mine, year - 1), [mine, year]);
  const [i, setI] = useState(0);
  const acc = ACC[kind];
  const word = kind === 'book' ? 'libros' : kind === 'movie' ? 'películas' : 'temporadas';
  const n = s.count[kind];
  const bestMonth = s.byMonth[kind].indexOf(Math.max(...s.byMonth[kind]));
  const best = s.best.filter((b, k, a) => a.findIndex((z) => z.item.id === b.item.id) === k);
  const worst = [...s.best].length ? mine.flatMap((it) => it.log.filter((l) => l.date?.startsWith(String(year)) && l.rating != null).map((l) => ({ it, l }))).sort((a, b) => a.l.rating! - b.l.rating!)[0] : undefined;
  const quarters = mine.flatMap((it) => it.log).filter((l) => l.date?.startsWith(String(year)) && l.rating != null && l.rating % 0.5 !== 0).length;

  const slides: ReactNode[] = [
    <><span style={{ opacity: 0.7 }}>Tu {year} en</span><div className="story-big" style={{ color: acc }}>{kind === 'book' ? 'libros' : kind === 'movie' ? 'películas' : 'series'}</div></>,
    <><span style={{ opacity: 0.7 }}>Este año has {kind === 'book' ? 'leído' : 'visto'}</span><div className="story-big" style={{ color: acc }}>{n}</div><span style={{ fontSize: 28, fontWeight: 700 }}>{word}</span>
      {prev.count[kind] > 0 && <span style={{ opacity: 0.7 }}>{n >= prev.count[kind] ? `${n - prev.count[kind]} más` : `${prev.count[kind] - n} menos`} que en {year - 1}</span>}</>,
    kind === 'book'
      ? <><span style={{ opacity: 0.7 }}>Eso son</span><div className="story-big" style={{ color: acc }}>{s.pages.toLocaleString('es-ES')}</div><span style={{ fontSize: 28, fontWeight: 700 }}>páginas</span>{s.longestBook && <span style={{ opacity: 0.7 }}>La más larga: {s.longestBook.title} ({s.longestBook.pages})</span>}</>
      : <><span style={{ opacity: 0.7 }}>Eso son unas</span><div className="story-big" style={{ color: acc }}>{Math.round(s.minutes / 60)}</div><span style={{ fontSize: 28, fontWeight: 700 }}>horas</span><span style={{ opacity: 0.7 }}>o {(s.minutes / 60 / 24).toLocaleString('es-ES', { maximumFractionDigits: 1 })} días seguidos sin parar</span></>,
    <><span style={{ opacity: 0.7 }}>Tu mes fuerte fue</span><div className="story-big" style={{ color: acc, fontSize: 64 }}>{MONTHS[bestMonth]}</div><span style={{ opacity: 0.7 }}>con {s.byMonth[kind][bestMonth]} {word}</span></>,
    <><span style={{ opacity: 0.7 }}>Tu nota media</span><div className="story-big" style={{ color: acc }}>{s.avgRating[kind] != null ? fmtRating(s.avgRating[kind]!) : '–'}</div>{quarters > 0 && <span style={{ opacity: 0.7 }}>Y usaste cuartos de estrella {quarters} veces</span>}
      {worst && <span style={{ opacity: 0.7 }}>La que menos te gustó: {worst.it.title} ({fmtRating(worst.l.rating)})</span>}</>,
    ...(s.topCreators[0] ? [<><span style={{ opacity: 0.7 }}>{kind === 'book' ? 'Tu autor del año' : kind === 'movie' ? 'Tu director del año' : 'Tu creador del año'}</span><div className="story-big" style={{ color: acc, fontSize: 56 }}>{s.topCreators[0].name}</div><span style={{ opacity: 0.7 }}>{s.topCreators[0].n} {word}</span></>] : []),
    ...(s.topGenres[0] ? [<><span style={{ opacity: 0.7 }}>Tu género</span><div className="story-big" style={{ color: acc, fontSize: 64 }}>{s.topGenres[0].name}</div>{s.topGenres[1] && <span style={{ opacity: 0.7 }}>seguido de {s.topGenres[1].name}</span>}</>] : []),
    <><span style={{ opacity: 0.7 }}>Lo mejor del año</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
        {best.slice(0, 6).map((b, k) => <div key={b.item.id} className="stack" style={{ gap: 4 }}><Cover item={b.item} /><b style={{ color: acc, fontSize: 14 }}>{k + 1}. ★ {fmtRating(b.entry.rating)}</b></div>)}
      </div></>,
    <><span style={{ opacity: 0.7 }}>Guárdalo o compártelo</span><div className="story-big" style={{ color: acc, fontSize: 56 }}>{n} {word}</div>
      <button className="btn primary" style={{ background: acc, color: '#000', position: 'relative', zIndex: 2 }} onClick={async (e) => { e.stopPropagation(); try { await shareOrDownload(await yearImage(kind, s), `${year}-${kind}.png`); } catch { showToast('No se pudo crear la imagen'); } }}><Icon name="share" size={18} /> Compartir imagen</button></>,
  ];

  useEffect(() => {
    if (i >= slides.length - 1) return;
    const t = setTimeout(() => setI((x) => Math.min(slides.length - 1, x + 1)), 5500);
    return () => clearTimeout(t);
  }, [i, slides.length]);

  if (!n) return <div className="story"><div className="story-body"><span>No hay nada apuntado en {year}.</span><button className="btn ghost" onClick={() => nav(-1)}>Volver</button></div></div>;

  return (
    <div className="story" style={{ background: `radial-gradient(circle at 30% 20%, ${acc}22, #000 60%)` }}>
      <div className="story-bars">{slides.map((_, k) => <div key={k}><i style={{ width: k < i ? '100%' : k === i ? '100%' : '0%', transition: k === i ? 'width 5.5s linear' : 'none' }} /></div>)}</div>
      <div className="row" style={{ justifyContent: 'flex-end', padding: '8px 12px 0' }}>
        <button className="iconbtn" style={{ background: 'rgba(255,255,255,.12)', color: '#fff', position: 'relative', zIndex: 3 }} aria-label="Cerrar" onClick={() => nav(-1)}><Icon name="x" size={18} /></button>
      </div>
      <div className="story-body" key={i}>{slides[i]}</div>
      <button className="story-tap" style={{ left: 0 }} aria-label="Anterior" onClick={() => setI(Math.max(0, i - 1))} />
      <button className="story-tap" style={{ right: 0 }} aria-label="Siguiente" onClick={() => (i < slides.length - 1 ? setI(i + 1) : nav(-1))} />
    </div>
  );
}
