import { z } from 'zod';
const date = z.string().datetime({ offset: true });
export const credentials = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(8, 'Use at least 8 characters').max(128)
}).strict();
const fields = {
  title: z.string().trim().min(1, 'Enter a title').max(120),
  description: z.string().max(2000),
  scheduledAt: date,
  priority: z.enum(['low', 'medium', 'high']).nullable()
};
export const newTask = z.object({ ...fields, description: fields.description.default(''), priority: fields.priority.default(null) }).strict();
export const taskPatch = z.object({ ...fields, status: z.enum(['in_progress', 'completed']) }).partial().strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export const listQuery = z.object({
  from: date.optional(), to: date.optional(), q: z.string().trim().min(2).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20)
}).strict().refine((v) => v.q ? !v.from && !v.to : v.from && v.to && Date.parse(v.from) < Date.parse(v.to), 'Send q, or a valid from and to');
export const user = z.object({ id: z.string(), email: z.string() });
export const task = z.object({ id: z.string(), ...fields, status: z.enum(['in_progress', 'completed']), createdAt: date, updatedAt: date });
