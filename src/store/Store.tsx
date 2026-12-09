import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { auth, demoMode } from '../firebase';
import { firestoreBackend, localBackend, type Backend } from './backend';
import { evaluateAchievements, type AchievementState } from '../lib/achievements';
import { enrichBook, enrichMovie } from '../lib/catalog';
import { DEFAULT_SETTINGS, type Goal, type Item, type Settings } from '../types';

interface Enrich { total: number; done: number; running: boolean }

interface StoreValue {
  ready: boolean;
  user: User | null;
  demo: boolean;
  items: Item[];
  goals: Goal[];
  settings: Settings;
  achievements: AchievementState[];
  error: string | null;
  enrich: Enrich;
  saveItem(i: Item): Promise<void>;
  saveItems(is: Item[], onProgress?: (n: number) => void): Promise<void>;
  deleteItem(id: string): Promise<void>;
  saveGoal(g: Goal): Promise<void>;
  deleteGoal(id: string): Promise<void>;
  saveSettings(s: Partial<Settings>): Promise<void>;
  /** Busca portadas y datos que falten (en segundo plano). */
  startEnrich(force?: boolean): void;
  toast: string | null;
  showToast(t: string): void;
  logout(): Promise<void>;
}

const Ctx = createContext<StoreValue | null>(null);
export const useStore = () => useContext(Ctx)!;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(demoMode);
  const [items, setItems] = useState<Item[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [settingsDoc, setSettingsDoc] = useState<Partial<Settings>>({});
  const [loaded, setLoaded] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [enrich, setEnrich] = useState<Enrich>({ total: 0, done: 0, running: false });
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (demoMode || !auth) return;
    return onAuthStateChanged(auth, (u) => { setUser(u); setAuthReady(true); });
  }, []);

  const backend = useMemo<Backend | null>(() => {
    if (demoMode) return localBackend();
    return user ? firestoreBackend(user.uid) : null;
  }, [user]);

  useEffect(() => {
    if (!backend) return;
    setLoaded(0);
    let errored = false;
    const fail = (e: Error) => {
      const code = (e as Error & { code?: string }).code ?? e.message;
      setError(code === 'permission-denied'
        ? 'Firebase no deja leer tus datos (permission-denied). Revisa que las reglas de Firestore estén publicadas.'
        : 'No se pudieron cargar tus datos: ' + code);
      if (!errored) { errored = true; setLoaded(3); }
    };
    const once = <T,>(set: (v: T) => void) => {
      let first = true;
      return (v: T) => { set(v); setError(null); if (first) { first = false; setLoaded((n) => n + 1); } };
    };
    const timer = setTimeout(() => setLoaded((n) => Math.max(n, 3)), 8000);
    const u = [
      backend.subscribe('items', once((d) => setItems(d as unknown as Item[])), fail),
      backend.subscribe('goals', once((d) => setGoals(d as unknown as Goal[])), fail),
      backend.subscribe('settings', once((d) => setSettingsDoc((d.find((x) => x.id === 'main') as Partial<Settings>) ?? {})), fail),
    ];
    return () => { clearTimeout(timer); u.forEach((f) => f()); };
  }, [backend]);

  const settings: Settings = useMemo(() => ({ ...DEFAULT_SETTINGS, ...settingsDoc }), [settingsDoc]);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.theme === 'dark' ? '#0E0F12' : '#F6F5F2');
  }, [settings.theme]);

  const achievements = useMemo(
    () => evaluateAchievements(items, settings.hiddenAchievements, settings.customAchievements),
    [items, settings.hiddenAchievements, settings.customAchievements],
  );

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const enrichRunning = useRef(false);

  const b = backend;

  const startEnrich = (force = false) => {
    if (enrichRunning.current || !b) return;
    const key = settings.tmdbKey;
    // force: también las que no se encontraron y las portadas de libro sin comprobar (Open Library por ISBN)
    const todo = itemsRef.current.filter((i) => (i.kind === 'book' || (key && i.kind === 'movie')) && (
      (!i.cover && (!i.coverMissing || force)) || (force && i.kind === 'book' && !!i.cover?.includes('openlibrary.org/b/isbn'))));
    if (!todo.length) return;
    enrichRunning.current = true;
    setEnrich({ total: todo.length, done: 0, running: true });
    (async () => {
      let done = 0;
      const buffer: Item[] = [];
      const flush = async () => { if (buffer.length) await b.putMany('items', buffer.splice(0) as never); };
      // varias a la vez, sin pasarnos con los límites de las APIs
      const queue = [...todo];
      const worker = async () => {
        while (queue.length) {
          const it = queue.shift()!;
          try {
            const extra = it.kind === 'book' ? await enrichBook(it) : await enrichMovie(key!, it);
            const fresh = itemsRef.current.find((x) => x.id === it.id) ?? it;
            buffer.push({ ...fresh, ...extra, updatedAt: new Date().toISOString() });
          } catch (e) {
            if (String(e).includes('TMDB no es válida')) { queue.length = 0; setError(String((e as Error).message)); }
          }
          done++;
          if (done % 10 === 0) { setEnrich({ total: todo.length, done, running: true }); await flush(); }
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      await flush();
      enrichRunning.current = false;
      setEnrich({ total: todo.length, done, running: false });
    })();
  };

  const showToast = (t: string) => { setToast(t); setTimeout(() => setToast((x) => (x === t ? null : x)), 2600); };

  const value: StoreValue = {
    ready: authReady && (!b || loaded >= 3),
    user,
    demo: demoMode,
    items, goals, settings, achievements, error, enrich, toast, showToast,
    saveItem: (i) => b!.put('items', i as never),
    saveItems: (is, p) => b!.putMany('items', is as never, p),
    deleteItem: (id) => b!.remove('items', id),
    saveGoal: (g) => b!.put('goals', g as never),
    deleteGoal: (id) => b!.remove('goals', id),
    saveSettings: (s) => b!.put('settings', { ...settingsDoc, ...s, id: 'main' } as never),
    startEnrich,
    logout: async () => { if (auth) await signOut(auth); },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
