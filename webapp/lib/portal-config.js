export const magazineNames = {tgb: 'The Golf Business', gk: 'GreenKeeping'};
export const portalOrigin = 'https://putterpress.com';
export function portalConfigured(env = process.env) {
  return env.PORTAL_ENABLED === 'true' && env.VERCEL_ENV === 'production' &&
    ['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','SUPABASE_SECRET_KEY','RESEND_API_KEY','CONTACT_FROM','CONTACT_RATE_LIMIT_SECRET'].every(k=>typeof env[k]==='string' && !!env[k].trim()) &&
    env.CONTACT_RATE_LIMIT_SECRET.length >= 32;
}
export function normalizeEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email.length <= 254 && /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/.test(email) ? email : null;
}
export function validPassword(value) {
  return typeof value === 'string' && value.length >= 12 && value.length <= 128;
}
export function coverage(original, matched) {
  return original === null || original === 0 ? null : Math.round(matched / original * 1000) / 10;
}
export function adminRouteForRoles(roles) {
  return roles.includes('admin') ? '/admin' : null;
}
export function searchTerm(value) {
  return typeof value === 'string' ? value.trim().replace(/[^\p{L}\p{N} @.\-']/gu,'').slice(0,100) : '';
}
