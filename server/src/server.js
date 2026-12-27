import mongoose from 'mongoose';
import { z } from 'zod';
import { createApp } from './app.js';
import { User, Task } from './models.js';
const env = z.object({ MONGODB_URI: z.string().min(1), SESSION_SECRET: z.string().min(32),
  APP_ORIGIN: z.string().url(), PORT: z.coerce.number().default(4000) }).parse(process.env);
await mongoose.connect(env.MONGODB_URI);
await Promise.all([User.init(), Task.init()]);
createApp({ secret: env.SESSION_SECRET, origin: env.APP_ORIGIN, production: process.env.NODE_ENV === 'production' })
  .listen(env.PORT);
