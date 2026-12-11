const EXPECTED_SUPABASE_URL = 'https://dpnjwqivamycwkzivycw.supabase.co';

function isPublicApiKey(value) {
  const key = String(value || '').trim();
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;

  // Compatibilidade com chaves anon legadas (JWT): só aceita role=anon.
  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return payload.role === 'anon';
  } catch {
    return false;
  }
}

function getSupabaseConfig(env = {}) {
  const url = String(env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const publishableKey = String(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (!url || !publishableKey) return null;
  if (url !== EXPECTED_SUPABASE_URL) throw new Error('WRONG_SUPABASE_PROJECT');
  if (!isPublicApiKey(publishableKey)) throw new Error('PUBLIC_SUPABASE_KEY_REQUIRED');
  return { url, publishableKey };
}

module.exports = { EXPECTED_SUPABASE_URL, getSupabaseConfig, isPublicApiKey };
