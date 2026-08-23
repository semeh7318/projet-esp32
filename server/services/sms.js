const settings = require('./settings');
let client = null;
if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
  client = require('twilio')(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
} else {
  console.warn('SMS: TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN not set — SMS sending is disabled, alerts will be logged as failed.');
}

async function sendSms(to, body) {
  const from = settings.get().twilioFromNumber;
  if (!client) return { status: 'failed', error: 'Twilio not configured' };
  if (!from) return { status: 'failed', error: 'No Twilio sender number configured' };
  if (!to) return { status: 'failed', error: 'Technician has no phone number on file' };
  try {
    await client.messages.create({ to, from, body });
    return { status: 'sent' };
  } catch (e) {
    return { status: 'failed', error: e.message };
  }
}

module.exports = { sendSms };
