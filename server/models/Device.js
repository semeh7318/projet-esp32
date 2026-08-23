const mongoose = require('mongoose');
const schema = new mongoose.Schema({ deviceId: { type: String, required: true, unique: true }, location: { type: String, default: 'Unknown' }, lastHeartbeat: { type: Date, default: Date.now }, online: { type: Boolean, default: true } }, { timestamps: true });
module.exports = mongoose.model('Device', schema);
