import { useEffect, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { task as taskShape, newTask } from '@todo/contracts';
import { api } from './api.js';

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const ymd = (d) => d.toLocaleDateString('en-CA');
const hm = (d) => d.toTimeString().slice(0, 5);
const label = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

async function fetchWeek(start, signal) {
  const all = [];
  for (let page = 1, more = true; more; page++) {
    const q = new URLSearchParams({ from: start.toISOString(), to: addDays(start, 7).toISOString(), page: String(page), limit: '100' });
    const res = await fetch(`/api/v1/tasks?${q}`, { signal });
    if (res.status === 401) window.dispatchEvent(new Event('expired'));
    if (!res.ok) throw new Error('Could not load tasks');
    const json = await res.json();
    all.push(...z.array(taskShape).parse(json.data));
    more = z.boolean().parse(json.meta.hasMore);
  }
  return all;
}

function TaskForm({ task, day, onClose, onSaved }) {
  const ref = useRef(null);
  const [error, setError] = useState('');
  const old = task && new Date(task.scheduledAt);
  const save = useMutation({ mutationFn: (body) => api(task ? `/tasks/${task.id}` : '/tasks', task ? 'PATCH' : 'POST', body),
    onSuccess: () => { onSaved(); onClose(); }, onError: (e) => setError(e.message) });
  useEffect(() => { ref.current?.showModal(); }, []);
  function submit(e) {
    e.preventDefault();
    const { date, time, ...v } = Object.fromEntries(new FormData(e.currentTarget));
    let when = new Date(`${date}T${time}`);
    if (Number.isNaN(when.getTime()) || hm(when) !== time) return setError('Choose a valid date and time');
    if (old && date === ymd(old) && time === hm(old)) when = old;
    const input = newTask.safeParse({ ...v, priority: v.priority || null, scheduledAt: when.toISOString() });
    if (!input.success) return setError(input.error.issues[0].message);
    save.mutate(input.data);
  }
  return <dialog ref={ref} onClose={onClose} aria-labelledby="form-title"
    className="mx-0 mb-0 mt-auto max-h-[90dvh] w-full max-w-full overflow-y-auto rounded-t-2xl backdrop:bg-black/40 sm:m-auto sm:max-w-md sm:rounded-2xl">
    <form onSubmit={submit} noValidate className="space-y-3 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between"><h2 id="form-title" className="font-bold">{task ? 'Edit task' : 'Add task'}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="size-11">✕</button></div>
      <label className="block text-sm">Task title<input name="title" defaultValue={task?.title} maxLength={120} autoFocus className="field" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm">Date<input name="date" type="date" defaultValue={ymd(old || day)} className="field" /></label>
        <label className="text-sm">Time<input name="time" type="time" defaultValue={old ? hm(old) : '09:00'} className="field" /></label>
      </div>
      <label className="block text-sm">Priority (optional)<select name="priority" defaultValue={task?.priority ?? ''} className="field">
        <option value="">None</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
      <label className="block text-sm">Description (optional)<textarea name="description" defaultValue={task?.description} maxLength={2000} rows={3} className="field" /></label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={save.isPending} className="btn w-full">{save.isPending ? 'Saving…' : task ? 'Save changes' : 'Add task'}</button>
    </form>
  </dialog>;
}

export default function Dashboard({ user, onLogout }) {
  const [day, setDay] = useState(() => new Date());
  const [editing, setEditing] = useState(undefined);
  const start = addDays(day, -((day.getDay() + 6) % 7));
  const qc = useQueryClient();
  const tasks = useQuery({ queryKey: ['tasks', user.id, ymd(start), Intl.DateTimeFormat().resolvedOptions().timeZone], queryFn: ({ signal }) => fetchWeek(start, signal) });
  const refresh = () => qc.invalidateQueries({ queryKey: ['tasks', user.id] });
  const change = useMutation({ mutationFn: ({ id, method, body }) => api(`/tasks/${id}`, method, body), onSuccess: refresh });
  const all = tasks.data ?? [];
  const done = all.filter((t) => t.status === 'completed').length;
  const percent = all.length ? Math.round(done / all.length * 100) : 0;
  const onDay = (d) => all.filter((t) => ymd(new Date(t.scheduledAt)) === ymd(d));
  const shown = onDay(day);
  return <main className="mx-auto max-w-5xl p-4 pb-28 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10">
    <section aria-label="Week summary">
      <header className="flex items-center justify-between gap-2"><p className="min-w-0 truncate text-sm">{user.email}</p><button onClick={onLogout} className="min-h-11 text-brand">Log out</button></header>
      <div className="flex items-center justify-between"><h1 className="text-sm font-medium">{label(start)} – {label(addDays(start, 6))}, {addDays(start, 6).getFullYear()}</h1>
        <div><button aria-label="Previous week" onClick={() => setDay(addDays(day, -7))} className="size-11">‹</button><button aria-label="Next week" onClick={() => setDay(addDays(day, 7))} className="size-11">›</button></div></div>
      <div className="grid grid-cols-7">{Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((d) => {
        const on = ymd(d) === ymd(day);
        return <button key={ymd(d)} aria-pressed={on} onClick={() => setDay(d)} className={`py-2 text-xs ${on ? 'bg-brand text-white' : ''}`}>
          {d.toLocaleDateString(undefined, { weekday: 'short' })}<br /><span className="text-sm">{d.getDate()}</span><br />{onDay(d).length ? '•' : '\u00a0'}</button>;
      })}</div>
      <div className="my-4 grid grid-cols-2 gap-4">
        <p className="bg-blue-50 p-4 text-sm">☑ Completed<strong className="block text-2xl">{tasks.data ? done : '–'}</strong></p>
        <p className="bg-red-100 p-4 text-sm">☒ Open<strong className="block text-2xl">{tasks.data ? all.length - done : '–'}</strong></p></div>
      <div className="flex justify-between font-medium"><span>Weekly progress</span><span>{percent}%</span></div>
      <progress value={percent} max="100" aria-label="Weekly progress" className="h-4 w-full accent-brand" />
    </section>
    <section className="mt-6 lg:mt-0">
      <div className="flex items-center justify-between"><h2 className="font-bold">{ymd(day) === ymd(new Date()) ? 'Tasks Today' : `Tasks, ${label(day)}`}</h2>
        <button onClick={() => setEditing(null)} className="btn fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] shadow-lg lg:static lg:shadow-none">+ Add Task</button></div>
      {tasks.isPending && <p className="py-4">Loading…</p>}
      {tasks.isError && <p role="alert" className="py-4">Could not load tasks. <button onClick={() => tasks.refetch()} className="min-h-11 underline">Retry</button></p>}
      {change.isError && <p role="alert" className="text-red-700">{change.error.message}</p>}
      {tasks.isSuccess && !shown.length && <p className="py-4 text-gray-600">No tasks for this day. Add one to get started.</p>}
      <ul>{shown.map((t) => <li key={t.id} className="flex items-start gap-1 border-b border-gray-200 py-2">
        <label className="flex size-11 shrink-0 justify-center pt-1"><input type="checkbox" aria-label={`Complete ${t.title}`} checked={t.status === 'completed'} disabled={change.isPending} className="size-5 accent-brand"
          onChange={() => change.mutate({ id: t.id, method: 'PATCH', body: { status: t.status === 'completed' ? 'in_progress' : 'completed' } })} /></label>
        <div className="min-w-0 flex-1 wrap-anywhere"><p className={t.status === 'completed' ? 'text-gray-500 line-through' : 'font-medium'}>{t.title}</p>
          <p className="text-xs text-gray-600">{new Date(t.scheduledAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} {t.priority && `· ${t.priority} priority`}</p>
          {t.description && <p className="text-sm text-gray-600">{t.description}</p>}</div>
        <button onClick={() => setEditing(t)} aria-label={`Edit ${t.title}`} className="size-11 shrink-0">✎</button>
        <button onClick={() => window.confirm(`Delete "${t.title}"?`) && change.mutate({ id: t.id, method: 'DELETE' })} aria-label={`Delete ${t.title}`} className="size-11 shrink-0">🗑</button>
      </li>)}</ul>
    </section>
    {editing !== undefined && <TaskForm task={editing} day={day} onClose={() => setEditing(undefined)} onSaved={refresh} />}
  </main>;
}
