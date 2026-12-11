const { getSupabaseConfig } = require('../shared/supabase-config.cjs');

module.exports = function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'Method not allowed' });
  }

  let config;
  try {
    config = getSupabaseConfig(process.env);
  } catch {
    config = null;
  }
  if (!config) {
    return response.status(503).json({ error: 'Supabase client configuration is unavailable.' });
  }

  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  return response.status(200).json(config);
};
