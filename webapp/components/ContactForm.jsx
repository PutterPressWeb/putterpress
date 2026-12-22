'use client';
import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { enquiryOptions } from '../lib/contact-options.js';

export default function ContactForm({ enabled, siteKey }) {
  const widget = useRef(null);
  const widgetId = useRef(null);
  const [apiReady, setApiReady] = useState(false);
  const [token, setToken] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    if (!enabled || !apiReady || !widget.current || !window.turnstile) return;
    widgetId.current = window.turnstile.render(widget.current, {
      sitekey: siteKey, theme: 'dark', size: 'flexible', action: 'contact',
      callback: setToken,
      'expired-callback': () => setToken(''),
      'error-callback': () => { setToken(''); setError(true); setFeedback('Verification is unavailable. Please try again or call us.'); },
    });
    return () => { if (widgetId.current !== null) window.turnstile?.remove(widgetId.current); widgetId.current = null; };
  }, [enabled, apiReady, siteKey]);

  async function submit(event) {
    event.preventDefault();
    if (!enabled || !token || busy.current) return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    // Use only known form fields; the widget's default hidden input is ignored.
    const payload = { enquiry: data.enquiry, name: data.name, email: data.email, message: data.message, website: data.website, token };
    busy.current = true;
    setSending(true);
    setFeedback('');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      setError(!response.ok);
      setFeedback(result.message || 'Please try again.');
      if (response.ok) form.reset();
    } catch {
      setError(true);
      setFeedback('We could not submit your message. Please try again or call us.');
    } finally {
      busy.current = false;
      setSending(false);
      setToken('');
      if (widgetId.current !== null) window.turnstile?.reset(widgetId.current);
    }
  }

  return <form className="contact-form" id="contact-form" onSubmit={submit}>
    <label htmlFor="enquiry">WHAT CAN WE HELP WITH?</label>
    <select id="enquiry" name="enquiry" defaultValue="" required disabled={!enabled || sending}>
      <option value="" disabled>Please select an enquiry type</option>
      {enquiryOptions.map(([key,label]) => <option key={key} value={key}>{label}</option>)}
    </select>
    <div className="field-row">
      <div><label htmlFor="person">YOUR NAME</label><input autoComplete="name" id="person" name="name" placeholder="Name" required maxLength={120} disabled={!enabled || sending}/></div>
      <div><label htmlFor="email">EMAIL ADDRESS</label><input autoComplete="email" id="email" name="email" placeholder="you@company.com" required type="email" maxLength={254} disabled={!enabled || sending}/></div>
    </div>
    <label htmlFor="message">YOUR MESSAGE</label>
    <textarea id="message" name="message" placeholder="Tell us a little about what you have in mind…" required rows="5" maxLength={5000} disabled={!enabled || sending}/>
    <div className="form-honeypot" aria-hidden="true"><label htmlFor="website">Leave blank</label><input id="website" name="website" tabIndex={-1} autoComplete="off"/></div>
    {enabled && <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={() => setApiReady(true)} onError={() => {setError(true); setFeedback('Verification is unavailable. Please call us instead.');}}/>
      <div className="turnstile-widget" ref={widget}/>
    </>}
    <button className="button button-lime" type="submit" disabled={!enabled || sending || !token}>{sending ? 'SENDING…' : 'SEND MESSAGE'} <span aria-hidden="true">↗</span></button>
    <p className="form-note">{enabled ? 'We will use your details to respond to your enquiry. Please do not include sensitive personal information.' : 'Contact enquiries will be available shortly. In the meantime, call us on '} {!enabled && <a href="tel:+443330503943">0333 050 3943</a>}</p>
    <p aria-live="polite" className="form-feedback" id="form-feedback" data-error={error}>{feedback}</p>
  </form>;
}
