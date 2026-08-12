/**
 * Tres Hermanas — SMS sending via Twilio.
 *
 * Fails soft (returns { success: false, error }) rather than throwing when
 * Twilio isn't configured or a send fails, mirroring the fail-soft convention
 * used for external API calls in demandForecastService.js.
 */

const twilio = require('twilio');

let cachedClient = null;

function getClient() {
  if (cachedClient) return cachedClient;

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!accountSid || !authToken) return null;

  cachedClient = twilio(accountSid, authToken);
  return cachedClient;
}

/**
 * @param {{ to: string, body: string }} params
 * @returns {Promise<{ success: boolean, sid?: string, error?: string }>}
 */
async function sendSms({ to, body }) {
  const from = process.env.TWILIO_FROM_NUMBER;
  const client = getClient();

  if (!client || !from) {
    console.warn('[sms] Twilio not configured — skipping send (missing TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM_NUMBER)');
    return { success: false, error: 'SMS not configured' };
  }

  try {
    const message = await client.messages.create({ to, from, body });
    return { success: true, sid: message.sid };
  } catch (err) {
    console.warn(`[sms] Twilio send to ${to} failed: ${err.message}`);
    return { success: false, error: err.message };
  }
}

module.exports = { sendSms };
