const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true }, email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false }, role: { type: String, enum: ['technician', 'admin'], default: 'technician' },
  phone: { type: String, trim: true, default: '' }, status: { type: String, enum: ['online', 'offline'], default: 'offline' }, lastSeen: { type: Date, default: Date.now },
  onCall: { type: Boolean, default: false }, active: { type: Boolean, default: true }
}, { timestamps: true });
schema.set('toJSON', { transform: (_doc, ret) => { delete ret.password; return ret; } });
module.exports = mongoose.model('Technician', schema);
