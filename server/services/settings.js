const Settings = require('../models/Settings');
let cache = { esp32ApiKey: process.env.ESP32_API_KEY || '', twilioFromNumber: process.env.TWILIO_FROM_NUMBER || '', smsFallbackRequired: false };

async function load() {
  const doc = await Settings.findOneAndUpdate({ singleton: 'default' }, {}, { upsert: true, new: true, setDefaultsOnInsert: true });
  cache = { esp32ApiKey: doc.esp32ApiKey, twilioFromNumber: doc.twilioFromNumber, smsFallbackRequired: doc.smsFallbackRequired };
  return cache;
}
async function update(patch) {
  const doc = await Settings.findOneAndUpdate({ singleton: 'default' }, { $set: patch }, { upsert: true, new: true, setDefaultsOnInsert: true });
  cache = { esp32ApiKey: doc.esp32ApiKey, twilioFromNumber: doc.twilioFromNumber, smsFallbackRequired: doc.smsFallbackRequired };
  return cache;
}
const get = () => cache;

module.exports = { load, update, get };
