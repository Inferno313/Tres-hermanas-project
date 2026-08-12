// Normalizes a raw phone number into E.164 format (required by Twilio).
// Returns null when the input can't be confidently normalized rather than
// throwing, so callers can treat it as "no valid phone on file".
function toE164(rawPhone) {
  if (!rawPhone || typeof rawPhone !== 'string') return null;

  const trimmed = rawPhone.trim();
  if (/^\+[1-9]\d{7,14}$/.test(trimmed)) return trimmed;

  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;

  return null;
}

module.exports = { toE164 };
