import SiteHeader from '../components/SiteHeader';
import ContactForm from '../components/ContactForm';
import CookieConsent from '../components/CookieConsent';
import { contactConfigured } from '../lib/contact-config.js';

// Read server configuration at request time, not during the build.
export const dynamic = 'force-dynamic';

export default function Home() {
  const enabled = contactConfigured();
  const siteKey = enabled ? process.env.TURNSTILE_SITE_KEY : '';
  return (
    <>

<a className="skip-link" href="#main">Skip to content</a>
<SiteHeader/>
<main id="main">
<section aria-labelledby="hero-title" className="hero">
<div aria-label="Coastal links golf course at sunset with putting green and flag" className="hero-photo" role="img"></div>
<div aria-hidden="true" className="hero-stripe"></div>
<div className="hero-content container">
<p className="eyebrow"><span className="eyebrow-line"></span> SPECIALIST GOLF INDUSTRY PUBLISHING</p>
<h1 id="hero-title">Two established<br/>titles. <span>One specialist<br/>publisher.</span></h1>
<p className="hero-subtitle">The Golf Business and GreenKeeping — trusted specialist reporting for the people behind golf.</p>
<a className="button button-outline" href="/register">REGISTER FOR MY COPY <span aria-hidden="true">↗</span></a>
</div>
<div className="hero-bottom container"><span>PUTTER PRESS / THE GOLF BUSINESS + GREENKEEPING</span><span>01 — 04</span></div>
</section>
<section aria-labelledby="about-title" className="about section container" id="about">
<div className="section-marker">01 / ABOUT</div>
<div className="about-main">
<h2 id="about-title">Established publications.<br/><span>Dedicated to golf.</span></h2>
<p>Putter Press brings together two respected specialist magazines, The Golf Business and GreenKeeping. Their established editorial coverage connects golf club leaders, PGA professionals, course managers, greenkeepers and industry suppliers — through practical reporting, expert analysis and the stories that matter to the industry.</p>
</div>
<span aria-hidden="true" className="outline-number">PP</span>
</section>
<section aria-labelledby="publications-title" className="publications section" id="publications">
<div className="container">
<div className="section-marker">02 / PUBLICATIONS</div>
<div className="section-heading"><h2 id="publications-title">Two publications.<br/><span>Deep industry roots.</span></h2><p>Read the latest news, features and insight from each publication on its dedicated website.</p></div>
<div className="publication-grid">
<div className="publication-item"><a aria-label="Visit The Golf Business website" className="publication-card" href="https://thegolfbusiness.co.uk/" rel="noopener noreferrer" target="_blank"><span className="card-kicker">01 / GOLF CLUB MANAGEMENT · LAUNCHED 2017</span><div className="publication-name golf-business">The<br/>Golf<br/>Business<span className="lime">.</span></div><p>The Golf Business reports on club management, membership, operations, commercial opportunities and the wider golf industry. Launched in 2017, it builds on decades of specialist editorial experience.</p><span aria-hidden="true" className="card-arrow">↗</span><span className="pub-visit">VISIT MAGAZINE ↗</span></a><a aria-label="THE GOLF BUSINESS on LinkedIn" className="publication-social" href="https://www.linkedin.com/company/thegolfbusiness/" rel="noopener noreferrer" target="_blank">FOLLOW ON LINKEDIN ↗</a></div>
<div className="publication-item"><a aria-label="Visit GreenKeeping website" className="publication-card" href="https://greenkeepingeu.com/" rel="noopener noreferrer" target="_blank"><span className="card-kicker">02 / GREENKEEPING · ESTABLISHED PUBLICATION</span><div className="publication-name greenkeeping">Green<span>Keeping</span><span className="lime">.</span></div><p>GreenKeeping covers course management, turf science, machinery, sustainability and the people who care for golf courses. Its published history stretches back more than two decades.</p><span aria-hidden="true" className="card-arrow">↗</span><span className="pub-visit">VISIT MAGAZINE ↗</span></a><a aria-label="GREENKEEPING on LinkedIn" className="publication-social" href="https://www.linkedin.com/company/greenkeeping/" rel="noopener noreferrer" target="_blank">FOLLOW ON LINKEDIN ↗</a></div>
</div>
</div>
</section>
<section aria-labelledby="solutions-title" className="solutions section" id="solutions">
<div className="container">
<div className="section-marker">03 / FOR YOUR BUSINESS</div>
<div className="solutions-lead">
<h2 id="solutions-title">Your message.<br/><span>The right audience.</span></h2>
<p className="solutions-intro">Reaching the people who run, manage and maintain golf clubs takes more than placing an advert. We help businesses plan effective campaigns across two established industry publications and their connected channels.</p>
</div>
<div className="solutions-grid">
<article className="solution-card"><span className="solution-number">01 / PRINT</span><h3>Print advertising &amp; strategy</h3><p>From well-placed display advertisements to imaginative, high-impact print formats, we can advise on creative positioning, timing and the right approach for your campaign.</p></article>
<article className="solution-card"><span className="solution-number">02 / CONTENT</span><h3>Editorial opportunities &amp; sponsored features</h3><p>Have news worth sharing? We welcome relevant story pitches and product news for independent editorial consideration. Clearly identified paid features offer another way to tell your story in greater depth.</p></article>
<article className="solution-card"><span className="solution-number">03 / LAUNCHES</span><h3>Product launches &amp; campaigns</h3><p>Introducing a new product, technology or service? We can plan coordinated launch activity, with a compelling message and clear calls to action.</p></article>
<article className="solution-card"><span className="solution-number">04 / DIGITAL</span><h3>Website advertising</h3><p>Build visibility through banner placements, sponsored positions and creative digital opportunities across our two specialist magazine websites.</p></article>
<article className="solution-card"><span className="solution-number">05 / EMAIL</span><h3>Email &amp; newsletter campaigns</h3><p>Speak to an engaged, industry-focused audience through newsletter advertising and tailored email campaign opportunities, subject to availability and consent.</p></article>
<article className="solution-card"><span className="solution-number">06 / SOCIAL</span><h3>LinkedIn &amp; campaign amplification</h3><p>Extend your reach with campaigns shaped for the publications’ professional LinkedIn communities, supported by integrated print and digital activity.</p></article>
</div>
<div className="print-opportunities" aria-labelledby="print-opportunities-title">
  <div className="print-opportunities-head">
    <div><span className="solution-number">GO BEYOND THE STANDARD PAGE</span><h3 id="print-opportunities-title">Creative print. <span>Standout ideas.</span></h3></div>
    <p>Sometimes the best way to get noticed is to do something unexpected with the magazine itself.</p>
  </div>
  <div className="print-format-grid">
    <div className="print-format"><strong>Cover wraps &amp; belly bands</strong><span>Put your brand around the magazine, where readers encounter it first.</span></div>
    <div className="print-format"><strong>Gatefold &amp; Z-fold covers</strong><span>Unfold a bigger story with striking multi-panel creative.</span></div>
    <div className="print-format"><strong>Loose &amp; bound-in inserts</strong><span>Add brochures, postcards, leaflets or useful take-away material.</span></div>
    <div className="print-format"><strong>Tip-ons &amp; cover mounts</strong><span>Attach a sample, card or printed item directly to a page or cover.</span></div>
    <div className="print-format"><strong>Sponsored supplements</strong><span>Give a product range, specialist subject or campaign more room to breathe.</span></div>
    <div className="print-format"><strong>Premium positions &amp; special finishes</strong><span>Explore inside covers, double-page spreads, fold-outs and distinctive print treatments.</span></div>
  </div>
  <p className="print-disclaimer">These are examples of formats we can explore with you; availability, production suitability, print specifications and costs are subject to confirmation for each publication.</p>
</div>
<div className="solutions-bottom"><p><strong>Not sure where to start?</strong> Tell us the people you want to reach and the action you want them to take. We’ll help shape a practical campaign rather than simply sell you an advertising slot.</p><a className="button button-outline" href="#contact">DISCUSS YOUR CAMPAIGN <span aria-hidden="true">↗</span></a></div>
</div></section><section aria-labelledby="editor-title" className="editor-section section" id="editor">
<div className="container">
<div className="section-marker">04 / THE EDITOR</div>
<div aria-hidden="true" className="editor-mobile-heading"><p className="editor-eyebrow">THE PERSON BEHIND THE PAGES</p><h2>Meet the <span>editor.</span></h2></div><div className="editor-grid">
<div className="editor-art"><img alt="Illustrated portrait of Alistair Dunsmuir, editor of The Golf Business and GreenKeeping" height="700" loading="lazy" src="/assets/editor.webp" width="700"/></div>
<div className="editor-copy">
<p className="editor-eyebrow">THE PERSON BEHIND THE PAGES</p>
<h2 id="editor-title">Meet the <span>editor.</span></h2>
<h3>Alistair Dunsmuir, BA (Hons)</h3>
<p className="editor-role">EDITOR · THE GOLF BUSINESS &amp; GREENKEEPING</p>
<p>Alistair graduated in 1999 with a BA (Hons) degree in History, Politics and Philosophy from the University of Southampton. He first wrote about golf while editing <em>Local Government News</em>, covering the management of municipal golf courses. In 2005, he became only the eighth editor of <em>Golf Club Management</em>, a publication established in 1935.</p>
<p>That publication became <em>The Golf Business</em> in 2017. Today, Alistair edits both <em>The Golf Business</em> and <em>GreenKeeping</em>, covering the people, ideas and decisions shaping golf clubs and golf course management.</p>
<div className="editor-links"><a href="https://www.linkedin.com/in/alistairdunsmuir/" rel="noopener noreferrer" target="_blank">ALISTAIR ON LINKEDIN ↗</a><a href="https://thegolfbusiness.co.uk/about-us/" rel="noopener noreferrer" target="_blank">READ MORE ↗</a></div>
</div>
</div>
</div>
</section>
<section aria-labelledby="contact-title" className="contact section container" id="contact">
<div className="section-marker">05 / CONTACT</div>
<div className="contact-layout">
<div className="contact-intro"><h2 id="contact-title">Let's start a<br/><span>conversation.</span></h2><p>Advertising opportunity? Editorial story? Partnership idea? We’d love to hear from you.</p><p>Call us on <a href="tel:+443330503943">0333 050 3943</a>.</p><div aria-hidden="true" className="contact-decor"><img alt="" src="/assets/logo-original.svg"/></div></div>
<ContactForm siteKey={siteKey} enabled={enabled}/>
</div>
</section>

</main>
<footer className="footer"><div className="container footer-inner"><a className="footer-brand" href="#top"><img alt="" height="44" src="/assets/logo-original.svg" width="44"/><span>PUTTER PRESS</span></a><span>© {new Date().getFullYear()} Putter Press Ltd. All rights reserved.</span><a href="#top">BACK TO TOP ↑</a></div><p className="container legal-note">Putter Press Limited · Registered in England and Wales · Company number 17606137 · Registered office: 27 Old Gloucester Street, Holborn, London, WC1N 3AX · Telephone: <a href="tel:+443330503943">0333 050 3943</a></p><CookieConsent/></footer>
    </>
  );
}
