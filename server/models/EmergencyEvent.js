const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  triggeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Technician', default: null }, triggeredByName: { type: String, required: true },
  source: { type: String, enum: ['web', 'esp32'], required: true }, deviceId: String, location: { type: String, required: true },
  message: { type: String, default: 'Emergency assistance requested' }, status: { type: String, enum: ['active', 'resolved'], default: 'active' },
  acknowledgedBy: [{ technician: { type: mongoose.Schema.Types.ObjectId, ref: 'Technician' }, name: String, acknowledgedAt: { type: Date, default: Date.now } }], resolvedAt: Date,
  smsLog: [{ technician: { type: mongoose.Schema.Types.ObjectId, ref: 'Technician' }, phone: String, status: { type: String, enum: ['sent', 'failed'] }, sentAt: { type: Date, default: Date.now }, error: String, ackToken: { type: String, select: false } }]
}, { timestamps: true });
module.exports = mongoose.model('EmergencyEvent', schema);
