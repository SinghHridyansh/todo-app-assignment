import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { credentials, user as userShape } from '@todo/contracts';
import { api } from './api.js';
import Dashboard from './Dashboard.jsx';
import './index.css';
const client = new QueryClient();
const readUser = (r) => userShape.parse(r.data);

function Auth({ signup, onUser }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { state } = useLocation();
  async function submit(e) {
    e.preventDefault();
    const input = credentials.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!input.success) return setError(input.error.issues[0].message);
    setBusy(true); setError('');
    try { onUser(readUser(await api(`/auth/${signup ? 'register' : 'login'}`, 'POST', input.data))); }
    catch (err) { setError(err.message); setBusy(false); }
  }
  return <main className="mx-auto min-h-dvh max-w-sm">
    <div className="h-28 bg-brand" />
    <form onSubmit={submit} noValidate className="space-y-4 p-6">
      <h1 className="text-2xl font-bold">{signup ? 'Create account' : 'Log in'}</h1>
      <label className="block text-sm">Email<input name="email" type="email" autoComplete="email" className="field" /></label>
      <label className="block text-sm">Password<input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} className="field" /></label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="btn w-full">{busy ? 'Please wait…' : signup ? 'Sign up' : 'Log in'}</button>
      <Link state={state} to={signup ? '/login' : '/signup'} className="block py-3 text-center underline">{signup ? 'I have an account' : 'Create an account'}</Link>
    </form>
  </main>;
}

function App() {
  const [user, setUser] = useState(undefined);
  const location = useLocation();
  const reset = async (next) => { await client.cancelQueries(); client.clear(); setUser(next); };
  useEffect(() => {
    api('/auth/me').then((r) => setUser(readUser(r))).catch(() => setUser(null));
    const expired = () => reset(null);
    window.addEventListener('expired', expired);
    return () => window.removeEventListener('expired', expired);
  }, []);
  if (user === undefined) return <p className="p-6">Loading…</p>;
  const from = location.state?.from ?? '/';
  const guest = (signup) => user ? <Navigate to={from} replace /> : <Auth key={String(signup)} signup={signup} onUser={reset} />;
  return <Routes>
    <Route path="/login" element={guest(false)} />
    <Route path="/signup" element={guest(true)} />
    <Route path="/" element={user ? <Dashboard key={user.id} user={user} onLogout={async () => {
      try { await api('/auth/logout', 'POST'); await reset(null); } catch (e) { window.alert(e.message); }
    }} /> : <Navigate to="/login" state={{ from: '/' }} replace />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}
createRoot(document.getElementById('root')).render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
