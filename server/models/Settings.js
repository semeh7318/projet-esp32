const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  singleton: { type: String, default: 'default', unique: true },
  esp32ApiKey: { type: String, default: () => process.env.ESP32_API_KEY || '' },
  twilioFromNumber: { type: String, default: () => process.env.TWILIO_FROM_NUMBER || '' },
  smsFallbackRequired: { type: Boolean, default: false }
}, { timestamps: true });
module.exports = mongoose.model('Settings', schema);
