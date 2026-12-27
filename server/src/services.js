import argon2 from 'argon2';
import { User, Task } from './models.js';
export const fail = (status, code, message) => Object.assign(new Error(message), { status, code });
const safeUser = (u) => ({ id: String(u._id), email: u.email });
const dto = (t) => ({ id: String(t._id), title: t.title, description: t.description, priority: t.priority, status: t.status,
  scheduledAt: t.scheduledAt.toISOString(), createdAt: t.createdAt.toISOString(), updatedAt: t.updatedAt.toISOString() });
const found = (t) => { if (!t) throw fail(404, 'NOT_FOUND', 'Task not found'); return dto(t); };

export async function register({ email, password }) {
  try { return safeUser(await User.create({ email, passwordHash: await argon2.hash(password) })); }
  catch (e) { if (e.code === 11000) throw fail(409, 'EMAIL_TAKEN', 'That email is already registered'); throw e; }
}
export async function login({ email, password }) {
  const u = await User.findOne({ email });
  if (!u || !(await argon2.verify(u.passwordHash, password))) throw fail(401, 'BAD_LOGIN', 'Invalid email or password');
  return safeUser(u);
}
export async function me(id) {
  const u = id && await User.findById(id);
  if (!u) throw fail(401, 'UNAUTHORIZED', 'Please log in');
  return safeUser(u);
}
export async function list(ownerId, { from, to, q, page, limit }) {
  const filter = { ownerId };
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: rx }, { description: rx }];
  } else filter.scheduledAt = { $gte: new Date(from), $lt: new Date(to) };
  const rows = await Task.find(filter).sort({ scheduledAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit + 1);
  return { data: rows.slice(0, limit).map(dto), meta: { page, limit, hasMore: rows.length > limit } };
}
export const get = async (ownerId, _id) => found(await Task.findOne({ _id, ownerId }));
export const create = async (ownerId, data) => dto(await Task.create({ ...data, ownerId }));
export const update = async (ownerId, _id, data) => found(await Task.findOneAndUpdate({ _id, ownerId }, { $set: data }, { new: true, runValidators: true }));
export const remove = async (ownerId, _id) => found(await Task.findOneAndDelete({ _id, ownerId }));
