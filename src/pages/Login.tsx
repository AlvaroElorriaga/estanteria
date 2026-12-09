import { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';

export function Login() {
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await signInWithEmailAndPassword(auth!, email.trim(), pass); }
    catch { setErr('Email o contraseña incorrectos.'); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="page" style={{ maxWidth: 420, justifyContent: 'center', minHeight: '100%' }}>
      <img src={import.meta.env.BASE_URL + 'icons/icon-192.png'} alt="" width={84} height={84} style={{ borderRadius: 20, alignSelf: 'center' }} />
      <h1 style={{ textAlign: 'center' }}>Estantería</h1>
      <p className="muted" style={{ textAlign: 'center', margin: 0 }}>Tus libros, películas y series</p>
      <label className="field">Email<input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
      <label className="field">Contraseña<input className="input" type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} required /></label>
      {err && <span style={{ color: 'var(--danger)' }}>{err}</span>}
      <button className="btn primary" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
    </form>
  );
}
