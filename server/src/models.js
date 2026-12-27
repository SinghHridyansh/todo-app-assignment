import mongoose from 'mongoose';
const { Schema, model } = mongoose;
export const User = model('User', new Schema({
  email: { type: String, required: true, unique: true }, passwordHash: { type: String, required: true }
}, { timestamps: true }));
const schema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, default: '', maxlength: 2000 },
  scheduledAt: { type: Date, required: true },
  priority: { type: String, enum: ['low', 'medium', 'high', null], default: null },
  status: { type: String, enum: ['in_progress', 'completed'], default: 'in_progress' }
}, { timestamps: true });
schema.index({ ownerId: 1, scheduledAt: 1, _id: 1 });
export const Task = model('Task', schema);
