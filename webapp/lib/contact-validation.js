import { enquiryOptions } from './contact-options.js';

export function validateContact(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const { enquiry, name, email, message, website, token } = input;
  if (![enquiry, name, email, message, website, token].every(v => typeof v === 'string')) return null;
  const label = enquiryOptions.find(([key]) => key === enquiry)?.[1];
  if (!label || website.trim() || !token.trim() || token.length > 2048) return null;
  const safeName = name.trim();
  const safeEmail = email.trim();
  const safeMessage = message.trim();
  if (!safeName || safeName.length > 120 || /[\r\n\x00]/.test(safeName)) return null;
  if (safeEmail.length > 254 || !/^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/.test(safeEmail)) return null;
  if (!safeMessage || safeMessage.length > 5000 || /\x00/.test(safeMessage)) return null;
  return { enquiry, label, name: safeName, email: safeEmail, message: safeMessage, token: token.trim() };
}

export function allowedOrigin(origin, configuredHosts) {
  if (!origin || !configuredHosts) return null;
  try {
    const url = new URL(origin);
    const hosts = configuredHosts.split(',').map(host => host.trim().toLowerCase()).filter(Boolean);
    if (!hosts.includes(url.hostname.toLowerCase())) return null;
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))) return null;
    return url.hostname;
  } catch { return null; }
}

export function buildMail(contact, recipient, from) {
  return {
    from,
    to: [recipient],
    reply_to: contact.email,
    subject: 'Putter Press website enquiry — ' + contact.label,
    text: [
      'Website enquiry: ' + contact.label,
      'Name: ' + contact.name,
      'Email: ' + contact.email,
      '',
      contact.message,
    ].join('\n'),
  };
}
