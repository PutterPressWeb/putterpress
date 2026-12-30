import RegistrationChoices from './RegistrationChoices';
import styles from './registration.module.css';

export default async function ReaderRegistration({searchParams}) {
  const params = await searchParams || {};
  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#reader-registration">Skip to registration</a>
      <header className={styles.header}>
        <div className={styles.wrap + ' ' + styles.headerInner}>
          <a className={styles.publisher} href="/" aria-label="Putter Press home">
            <img src="/assets/logo.svg" alt="" width="48" height="26" />
            <span>PUTTER<br/>PRESS</span>
          </a>
          <a className={styles.headerLabel} href="/login">Log in →</a>
        </div>
      </header>
      <main id="reader-registration">
        <section className={styles.registration} id="get-started">
          <div className={styles.wrap}>
              <div className={styles.brandRow + " " + styles.registrationBrands"} aria-label="The Golf Business and GreenKeeping">
                <div className={styles.tgbMark} aria-label="The Golf Business">
                  <span>The Golf</span><span>Business<span className={styles.markDot}>.</span></span>
                </div>
                <span className={styles.brandDivider} aria-hidden="true" />
                <div className={styles.gkMark} aria-label="GreenKeeping"><span>Green<span>Keeping</span><span className={styles.markDot}>.</span></span></div>
              </div>
            <div className={styles.sectionHead}>
              <p className={styles.sectionLabel}>YOUR READER ACCOUNT</p>
              <h1>Let's get you started.</h1>
              <p><strong>Already receiving one of our magazines?</strong> You need to register and check your details to continue receiving your magazine. New to our publications? Register for your free digital editions.</p>
            </div>
            <RegistrationChoices source={params.source==='tgb'||params.source==='gk'?params.source:'web'} />
          </div>
        </section>

        <section className={styles.benefits}>
          <div className={styles.wrap}>
            <div className={styles.sectionHead}>
              <p className={styles.sectionLabel}>ONE ACCOUNT. TWO MAGAZINES.</p>
              <h2>Made for your working life.</h2>
            </div>
            <div className={styles.benefitGrid}>
              <article>
                
                <h3>Free digital editions</h3>
                <p>Receive The Golf Business, GreenKeeping or both by email — free for every reader, with no limit per club or course.</p>
              </article>
              <article>
                
                <h3>Keep your details current</h3>
                <p>Confirm your club, role and the best address for magazine deliveries.</p>
              </article>
              <article>
                
                <h3>Print subscription offers</h3>
                <p>Register your interest in a paid printed subscription. Extra complimentary copies are only available at the discretion of the Editor.</p>
              </article>
            </div>
          </div>
        </section>
      </main>
      <footer className={styles.footer}>
        <div className={styles.wrap + ' ' + styles.footerInner}>
          <div><strong>Putter Press</strong><p>Publisher of The Golf Business &amp; GreenKeeping.</p></div>
          <div className={styles.footerLinks}><a href="/#contact">Need help?</a><a href="/">Publisher website ↗</a></div>
        </div>
      </footer>
    </div>
  );
}
