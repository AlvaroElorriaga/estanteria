import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { useStore } from './store/Store';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Home } from './pages/Home';
import { Shelf } from './pages/Shelf';
import { Lists } from './pages/Lists';
import { ItemPage } from './pages/ItemPage';
import { Add } from './pages/Add';
import { Scan } from './pages/Scan';
import { Import } from './pages/Import';
import { StatsPage } from './pages/StatsPage';
import { Wrapped } from './pages/Wrapped';
import { Achievements } from './pages/Achievements';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  const { ready, user, demo, error, startEnrich, items } = useStore();
  const { pathname } = useLocation();
  useEffect(() => { document.getElementById('main')?.scrollTo(0, 0); }, [pathname]);
  // al abrir, sigue buscando portadas que se quedaran a medias
  const hasItems = items.length > 0;
  useEffect(() => { if (ready && hasItems) { const t = setTimeout(startEnrich, 3000); return () => clearTimeout(t); } }, [ready, hasItems]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready) {
    return (
      <div style={{ height: '100%', display: 'grid', placeItems: 'center' }}>
        <div className="stack" style={{ alignItems: 'center', padding: 24, textAlign: 'center' }}>
          <img src={import.meta.env.BASE_URL + 'icons/icon-192.png'} alt="Cargando Estantería" width={72} height={72} style={{ borderRadius: 16, opacity: 0.9 }} />
          {error ? <span style={{ color: 'var(--danger)' }}>{error}</span> : <span className="muted small">Cargando…</span>}
        </div>
      </div>
    );
  }
  if (!demo && !user) return <Login />;
  if (pathname.startsWith('/resumen/')) return <Routes><Route path="/resumen/:year/:kind" element={<Wrapped />} /></Routes>;

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/estanteria" element={<Shelf />} />
        <Route path="/listas" element={<Lists />} />
        <Route path="/item/:id" element={<ItemPage />} />
        <Route path="/anadir/:kind" element={<Add />} />
        <Route path="/escanear" element={<Scan />} />
        <Route path="/importar" element={<Import />} />
        <Route path="/estadisticas" element={<StatsPage />} />
        <Route path="/logros" element={<Achievements />} />
        <Route path="/ajustes" element={<SettingsPage />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </Layout>
  );
}
