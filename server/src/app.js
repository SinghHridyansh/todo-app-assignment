import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { credentials, newTask, taskPatch, listQuery } from '@todo/contracts';
import * as s from './services.js';

export function createApp({ secret, origin, production }) {
  const app = express();
  const api = express.Router();
  const cookie = { httpOnly: true, sameSite: 'lax', secure: production, path: '/' };
  if (production) app.set('trust proxy', 1);
  api.get('/health', (req, res) => {
    const ok = mongoose.connection.readyState === 1;
    res.status(ok ? 200 : 503).json({ data: { ok } });
  });
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET' && req.get('origin') !== origin) return next(s.fail(403, 'BAD_ORIGIN', 'Request blocked'));
    next();
  });
  api.use(express.json({ limit: '20kb' }));
  api.use(session({ name: 'sid', secret, resave: false, saveUninitialized: false,
    store: MongoStore.create({ client: mongoose.connection.getClient() }),
    cookie: { ...cookie, maxAge: 7 * 24 * 3600 * 1000 } }));

  const signIn = (service, status) => async (req, res) => {
    const user = await service(credentials.parse(req.body));
    await new Promise((ok, no) => req.session.regenerate((e) => e ? no(e) : ok()));
    req.session.userId = user.id;
    res.status(status).json({ data: user });
  };
  const limiter = () => rateLimit({ windowMs: 15 * 60 * 1000, limit: 20,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again later.' } } });
  api.post('/auth/register', limiter(), signIn(s.register, 201));
  api.post('/auth/login', limiter(), signIn(s.login, 200));
  api.get('/auth/me', async (req, res) => res.json({ data: await s.me(req.session.userId) }));
  api.post('/auth/logout', (req, res, next) => req.session.destroy((e) => e ? next(e) : res.clearCookie('sid', cookie).status(204).end()));

  const auth = (req, res, next) => next(req.session.userId ? undefined : s.fail(401, 'UNAUTHORIZED', 'Please log in'));
  const taskId = (req) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw s.fail(400, 'BAD_ID', 'Invalid task ID');
    return req.params.id;
  };
  api.get('/tasks', auth, async (req, res) => res.json(await s.list(req.session.userId, listQuery.parse(req.query))));
  api.post('/tasks', auth, async (req, res) => res.status(201).json({ data: await s.create(req.session.userId, newTask.parse(req.body)) }));
  api.get('/tasks/:id', auth, async (req, res) => res.json({ data: await s.get(req.session.userId, taskId(req)) }));
  api.patch('/tasks/:id', auth, async (req, res) => res.json({ data: await s.update(req.session.userId, taskId(req), taskPatch.parse(req.body)) }));
  api.delete('/tasks/:id', auth, async (req, res) => { await s.remove(req.session.userId, taskId(req)); res.status(204).end(); });
  api.use((req, res, next) => next(s.fail(404, 'NOT_FOUND', 'Not found')));
  app.use('/api/v1', api);

  if (production) {
    const dist = fileURLToPath(new URL('../../client/dist', import.meta.url));
    app.use(express.static(dist));
    app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: dist }));
  }
  app.use((err, req, res, next) => {
    const zod = err.name === 'ZodError';
    const status = zod ? 400 : err.status ?? 500;
    if (status === 500) console.error(err.name, err.message);
    res.status(status).json({ error: {
      code: zod ? 'VALIDATION' : err.code ?? 'ERROR',
      message: zod ? err.issues[0].message : status === 500 ? 'Something went wrong' : err.message } });
  });
  return app;
}
