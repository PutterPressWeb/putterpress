// Import from server code only. Secret values are never sent to client components.
export const requiredContactEnv = [
  'SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'RESEND_API_KEY', 'CONTACT_FROM',
  'TURNSTILE_SITE_KEY', 'TURNSTILE_SECRET_KEY', 'CONTACT_ALLOWED_HOSTS',
  'CONTACT_RATE_LIMIT_SECRET',
];
export function contactConfigured(env = process.env) {
  return env.CONTACT_ENABLED === 'true'
    && requiredContactEnv.every(name => typeof env[name] === 'string' && env[name].trim())
    && env.CONTACT_RATE_LIMIT_SECRET.length >= 32;
}
