import { useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { Sheet } from './ui';
import { useStore } from '../store/Store';

const MAIN = [
  { to: '/', label: 'Inicio', icon: 'home' },
  { to: '/estanteria', label: 'Estantería', icon: 'shelf' },
  { to: '/listas', label: 'Listas', icon: 'list' },
  { to: '/estadisticas', label: 'Estadísticas', icon: 'chart' },
  { to: '/logros', label: 'Logros', icon: 'trophy' },
];

export const ADD_ACTIONS = [
  { to: '/anadir/book', label: 'Libro', sub: 'Busca por título o autor', icon: 'plus' },
  { to: '/escanear', label: 'Escanear un libro', sub: 'Con el código de barras de la contraportada', icon: 'barcode' },
  { to: '/anadir/movie', label: 'Película', sub: 'Busca por título', icon: 'plus' },
  { to: '/anadir/series', label: 'Serie', sub: 'Busca por título', icon: 'plus' },
  { to: '/importar', label: 'Importar', sub: 'Desde Goodreads o Letterboxd', icon: 'upload' },
];

export function Layout({ children }: { children: ReactNode }) {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [add, setAdd] = useState(false);
  const { error, toast, enrich } = useStore();
  const on = (to: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to));
  const go = (to: string) => { setAdd(false); nav(to); };

  return (
    <div className="app">
      <nav className="sidebar" aria-label="Secciones">
        <div className="row" style={{ padding: '0 8px 22px' }}>
          <img src={import.meta.env.BASE_URL + 'icons/icon-192.png'} alt="" width={32} height={32} style={{ borderRadius: 8 }} />
          <span className="display" style={{ fontSize: 20 }}>Estantería</span>
        </div>
        {MAIN.map((m) => (
          <button key={m.to} className={'side-item' + (on(m.to) ? ' on' : '')} onClick={() => go(m.to)}>
            <Icon name={m.icon} size={19} />{m.label}
          </button>
        ))}
        <div style={{ flex: 1, minHeight: 16 }} />
        <button className="btn primary" onClick={() => setAdd(true)}><Icon name="plus" size={18} /> Añadir</button>
        <button className={'side-item' + (on('/ajustes') ? ' on' : '')} style={{ marginTop: 6 }} onClick={() => go('/ajustes')}><Icon name="gear" size={19} />Ajustes</button>
      </nav>

      <main className="main" id="main">
        {error && <div className="card small" role="alert" style={{ margin: 'calc(env(safe-area-inset-top) + 12px) 16px 0', color: 'var(--danger)' }}>{error}</div>}
        {children}
      </main>

      <nav className="tabbar" aria-label="Secciones">
        <button className={'tab' + (on('/') ? ' on' : '')} onClick={() => go('/')}><Icon name="home" />Inicio</button>
        <button className={'tab' + (on('/estanteria') ? ' on' : '')} onClick={() => go('/estanteria')}><Icon name="shelf" />Estantería</button>
        <button className="fab" aria-label="Añadir" onClick={() => setAdd(true)}><Icon name="plus" size={26} /></button>
        <button className={'tab' + (on('/listas') ? ' on' : '')} onClick={() => go('/listas')}><Icon name="list" />Listas</button>
        <button className={'tab' + (on('/estadisticas') || on('/logros') ? ' on' : '')} onClick={() => go('/estadisticas')}><Icon name="chart" />Stats</button>
      </nav>

      <Sheet open={add} onClose={() => setAdd(false)} title="Añadir">
        {ADD_ACTIONS.map((a) => (
          <button key={a.to} className="list-item" onClick={() => go(a.to)}>
            <span className="badge"><Icon name={a.icon} size={20} /></span>
            <span className="stack" style={{ gap: 2 }}><b>{a.label}</b><span className="small muted">{a.sub}</span></span>
          </button>
        ))}
      </Sheet>
      {toast && <div className="toast" role="status">{toast}</div>}
      {enrich.running && !toast && (
        <div className="toast" role="status" style={{ background: 'var(--surface2)', color: 'var(--text)' }}>
          Buscando portadas… {enrich.done} de {enrich.total}
        </div>
      )}
    </div>
  );
}
