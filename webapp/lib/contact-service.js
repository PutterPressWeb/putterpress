import { createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { contactConfigured } from './contact-config.js';
import { allowedOrigin, buildMail, validateContact } from './contact-validation.js';

const reply = (status, message, extra = {}) => ({ status, body: { message }, headers: { 'Cache-Control': 'no-store', ...extra } });
const unavailable = () => reply(503, 'Our contact form is temporarily unavailable. Please call 0333 050 3943.');
const failed = () => reply(502, 'We could not submit your message. Please try again or call us.');

async function limitedJson(request, maxBytes = 25000) {
  if (!request.body) throw new Error('Empty request');
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw new Error('Too large'); }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } finally { reader.releaseLock(); }
}

// Dependencies can be substituted in tests without making any network requests.
export async function handleContact(request, env = process.env, deps = {}) {
  const requestFetch = deps.fetch || fetch;
  const makeClient = deps.createClient || createClient;
  if (!contactConfigured(env)) return unavailable();
  const host = allowedOrigin(request.headers.get('origin'), env.CONTACT_ALLOWED_HOSTS);
  if (!host) return reply(403, 'Please submit your enquiry from the Putter Press website.');
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return reply(415, 'Invalid request.');
  }
  let contact;
  try { contact = validateContact(await limitedJson(request)); } catch {}
  if (!contact) return reply(400, 'Please check the enquiry, name, email and message fields, and complete verification.');

  // Vercel's own forwarded IP header is used only on Vercel. No caller-supplied
  // fallback forwarding headers are trusted. Use a single local test bucket.
  const ip = env.VERCEL === '1' ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() : 'local-development';
  if (!ip) return unavailable();

  try {
    const verification = await requestFetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: contact.token }),
      signal: AbortSignal.timeout(8000),
    });
    if (!verification.ok) return unavailable();
    const verified = await verification.json();
    if (!verified.success || verified.hostname !== host || verified.action !== 'contact') {
      return reply(400, 'Verification expired or failed. Please complete it again.');
    }

    const db = makeClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (url, opts = {}) => requestFetch(url, { ...opts, signal: AbortSignal.timeout(8000) }) },
    });
    // Hash the IP before storing it; no raw IP, message or email is logged to this database.
    const bucket = createHmac('sha256', env.CONTACT_RATE_LIMIT_SECRET).update(ip).digest('hex');
    const limit = await db.rpc('consume_contact_quota', { client_key: bucket });
    if (limit.error) return unavailable();
    if (limit.data !== true) return reply(429, 'Too many enquiries in a short time. Please try again later or call us.', { 'Retry-After': '600' });

    const destination = await db.from('contact_destinations').select('recipient').eq('enquiry', contact.enquiry).eq('active', true).maybeSingle();
    if (destination.error || !destination.data?.recipient) return unavailable();

    const sent = await requestFetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(buildMail(contact, destination.data.recipient, env.CONTACT_FROM)),
      signal: AbortSignal.timeout(10000),
    });
    if (!sent.ok) return failed();
    const result = await sent.json();
    if (!result.id) return failed();
    return reply(200, 'Thank you. Your message has been submitted to Putter Press.');
  } catch {
    // Don't reveal credentials, destinations, provider errors or personal data.
    return unavailable();
  }
}
