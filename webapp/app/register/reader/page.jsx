import RegistrationChoices from '../RegistrationChoices';
import styles from '../registration.module.css';

export const metadata = {
  title: 'Reader registration | The Golf Business & GreenKeeping | Putter Press',
  description: 'Register to receive free digital editions of The Golf Business and GreenKeeping, or check and update your existing magazine delivery details.',
  robots: { index: false, follow: false },
};

export default async function RegistrationPage({searchParams}) {
  const params=await searchParams; const club=params.role==='club'; const source=params.source==='tgb'?'The Golf Business':params.source==='gk'?'GreenKeeping':null;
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
        <section className={styles.hero}>
          <div className={styles.heroImage} aria-hidden="true" />
          <div className={styles.wrap + ' ' + styles.heroInner}>
            <div className={styles.heroCopy}>
              <div className={styles.brandRow} aria-label="The Golf Business and GreenKeeping">
                <div className={styles.tgbMark} aria-label="The Golf Business">
                  <span>The Golf</span><span>Business<span className={styles.markDot}>.</span></span>
                </div>
                <span className={styles.brandDivider} aria-hidden="true" />
                <div className={styles.gkMark} aria-label="GreenKeeping"><span>Green<span>Keeping</span><span className={styles.markDot}>.</span></span></div>
              </div>
              <p className={styles.eyebrow}>{club ? "GOLF CLUB REPRESENTATIVES" : source ? "WELCOME, "+source.toUpperCase()+" READERS" : "FOR THE PEOPLE BEHIND GOLF"}</p>
              <h1>{club?<>Keep your club’s <em>details current.</em></>:<>Stay connected<br className={styles.desktopBreak}/> to your <em>industry.</em></>}</h1>
              <p className={styles.intro}>Already receive one of our magazines? Help us get your next issue to the right person. New to our publications? Sign up for your free digital editions.</p>
              <a href="#get-started" className={styles.primary}>Get started <span aria-hidden="true">→</span></a>
              <p className={styles.heroNote}>Free to register. Choose either magazine or both.</p>
            </div>
            <div className={styles.heroCaption}>
              <span></span> Supporting golf club professionals, on and off the course.
            </div>
          </div>
        </section>

        <section className={styles.registration} id="get-started">
          <div className={styles.wrap}>
            <div className={styles.sectionHead}>
              <p className={styles.sectionLabel}>YOUR READER ACCOUNT</p>
              <h2>Let's get you started.</h2>
              <p>Whether you already receive our magazines or would like to start reading them, you’re in the right place.</p>
            </div>
            <RegistrationChoices source={params.source==='tgb'||params.source==='gk'?params.source:'web'} />
            <p className={styles.reassurance}>Already on our mailing list? Registering will help us keep your delivery details up to date.</p>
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
