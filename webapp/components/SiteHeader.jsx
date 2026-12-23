'use client';
import { useState } from 'react';

const links = [
  ['#about', 'ABOUT'],
  ['#solutions', 'FOR ADVERTISERS'],
  ['#publications', 'PUBLICATIONS'],
  ['#editor', 'THE EDITOR'],
  ['#contact', 'CONTACT'],
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header" id="top">
      <a aria-label="Putter Press — homepage" className="brand" href="#top">
        <img alt="" height="116" src="/assets/logo.svg" width="152"/>
        <span className="brand-type">PUTTER<br/>PRESS</span>
      </a>
      <div className="header-actions"><button type="button" aria-controls="primary-nav" aria-expanded={open} aria-label={open ? 'Close navigation' : 'Open navigation'} className="menu-toggle" onClick={() => setOpen(v => !v)}><span/><span/></button>
      <nav aria-label="Main navigation" className={open ? 'nav open' : 'nav'} id="primary-nav">
        {links.map(([href, label]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>)}
      </nav><a href="/login" className="header-login">LOG IN <span aria-hidden="true">↗</span></a></div>
    </header>
  );
}
