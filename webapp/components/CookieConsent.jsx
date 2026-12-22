'use client';
import { useEffect, useRef, useState } from 'react';

const KEY = 'putterpress-analytics-consent-v1';
const ID = 'G-JG566G87GB';

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const loaded = useRef(false);

  function beginAnalytics() {
    // Don't contaminate production analytics with development or Vercel previews.
    if (loaded.current || !['putterpress.com','www.putterpress.com','putterpress.co.uk','www.putterpress.co.uk'].includes(location.hostname)) return;
    loaded.current = true;
    window['ga-disable-' + ID] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', ID);
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ID);
    document.head.appendChild(script);
  }
  useEffect(() => {
    let choice;
    try { choice = localStorage.getItem(KEY); } catch {}
    if (choice === 'accepted') beginAnalytics();
    if (!['accepted','rejected'].includes(choice) || location.hash === '#pp-consent-panel') setVisible(true);
  }, []);

  function choose(choice) {
    try { localStorage.setItem(KEY, choice); } catch {}
    setVisible(false);
    if (location.hash === '#pp-consent-panel') history.replaceState(null, '', location.pathname + location.search);
    if (choice === 'accepted') beginAnalytics();
    else {
      window['ga-disable-' + ID] = true;
      // Remove GA cookies set on the host or the parent domain.
      for (const cookie of document.cookie.split(';')) {
        const name = cookie.split('=')[0].trim();
        if (name === '_ga' || name.startsWith('_ga_') || name === '_gid' || name.startsWith('_gat')) {
          document.cookie = name + '=; Max-Age=0; path=/';
          const domain = location.hostname.replace(/^www\./, '');
          document.cookie = name + '=; Max-Age=0; path=/; domain=.' + domain;
        }
      }
      if (loaded.current) location.reload();
    }
  }

  return <>
    <div className="container"><button type="button" className="pp-preferences-control-button" id="pp-preferences-control" onClick={() => setVisible(true)}>COOKIE SETTINGS</button></div>
    <div className="pp-consent-panel" id="pp-consent-panel" role="region" aria-label="Analytics cookie choices" hidden={!visible}>
      <h2>Help us improve Putter Press</h2>
      <p>We use optional Google Analytics cookies to understand how people use this website. Analytics will only run if you choose to accept. You can change your choice using Cookie Settings in the footer.</p>
      <div className="pp-consent-actions">
        <button type="button" onClick={() => choose('rejected')}>Reject analytics</button>
        <button className="pp-consent-allow" type="button" onClick={() => choose('accepted')}>Accept analytics</button>
      </div>
    </div>
  </>;
}
