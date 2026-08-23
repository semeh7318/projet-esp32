const crypto = require('crypto');
const Technician = require('../models/Technician');
const { sendSms } = require('./sms');

function ackLink(eventId, token) {
  const base = process.env.CLIENT_URL || 'http://localhost:5173';
  return `${base}/ack/${eventId}?token=${token}`;
}

function smsBody(event, technician) {
  const when = new Date(event.createdAt || Date.now()).toLocaleString();
  return `LEONI EMERGENCY\n${event.triggeredByName} · ${event.location}\n${when}\nAcknowledge: ${ackLink(event._id, technician._ackToken)}`;
}

async function recipients() {
  const onCall = await Technician.find({ active: true, onCall: true });
  if (onCall.length) return onCall;
  return Technician.find({ active: true });
}

async function dispatchEmergencySms(event) {
  const techs = await recipients();
  const results = await Promise.all(techs.map(async tech => {
    const ackToken = crypto.randomBytes(24).toString('hex');
    tech._ackToken = ackToken;
    const outcome = tech.phone ? await sendSms(tech.phone, smsBody(event, tech)) : { status: 'failed', error: 'No phone number on file' };
    return { technician: tech._id, phone: tech.phone || '', status: outcome.status, sentAt: new Date(), error: outcome.error, ackToken };
  }));
  event.smsLog.push(...results);
  await event.save();
  return results;
}

module.exports = { dispatchEmergencySms, ackLink };
