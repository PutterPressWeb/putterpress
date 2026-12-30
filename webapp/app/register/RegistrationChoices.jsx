'use client';

import { useState,useActionState } from 'react';
import {beginReaderRegistration} from '../login/actions';
import portal from '../../components/portal/portal.module.css';
import styles from './registration.module.css';

const choices = [
  { id: 'existing', label: 'I already receive a magazine', description: 'Confirm or update the name, club and mailing address we have for you.', action: 'Check my details', icon: 'mail' },
  { id: 'new', label: 'I’m new to the magazines', description: 'Join our reader community and choose which free digital editions to receive.', action: 'Register as a reader', icon: 'device' },
];

export default function RegistrationChoices({source='web'}) {
  const [choice, setChoice] = useState(null);
  const [state,submit,pending]=useActionState(beginReaderRegistration,{});
  return (
    <>
      <div className={styles.choiceGrid}>
        {choices.map(item => (
          <article className={styles.choiceCard} key={item.id}>
            <div className={styles.choiceIcon} aria-hidden="true">
              {item.icon === 'mail' ? (
                <svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="26" height="20" rx="2"/><path d="m4 8 12 10L28 8"/></svg>
              ) : (
                <svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="2" width="16" height="28" rx="2"/><path d="M13 6h6M14 26h4M12 11h8M12 15h8M12 19h5"/></svg>
              )}
            </div>
            <h3>{item.label}</h3>
            <p>{item.description}</p>
            <button className={item.id === 'existing' ? styles.choiceButton : styles.choiceSecondary} aria-expanded={choice === item.id} aria-controls="registration-preview" onClick={() => setChoice(current => current === item.id ? null : item.id)} type="button">{item.action}<span aria-hidden="true">→</span></button>
          </article>
        ))}
      </div>
      <div aria-live="polite" id="registration-preview">
        {choice && (
          <div className={styles.previewMessage}>
            <strong>{choice === 'existing' ? 'Checking your existing delivery details' : 'Registering for free digital editions'}</strong>
            {state.stage==='check-email'?<><p role="status"><strong>Check your inbox and junk folder.</strong> {state.message} If you already have a password, <a href="/login">log in</a> or request a reset there.</p></>:<div className={portal.authForm} style={{marginTop:16,maxWidth:520}}><form action={submit}><input name="source" type="hidden" value={source}/><label htmlFor="reader-email">Your business email address (preferred)</label><input id="reader-email" name="email" type="email" required autoComplete="email" placeholder="you@yourclub.co.uk"/><p>Use your personal email if you don't have a business address. We'll send a secure link to verify your email and set your password. Your existing print deliveries won't change until we verify your claim.</p>{state.error&&<p className={portal.error} role="alert">{state.error}</p>}<button className={portal.primary} disabled={pending}>{pending?'Sending…':'Send verification link'} →</button></form><p>Already registered? <a href="/login">Log in</a></p></div>}
          </div>
        )}
      </div>
    </>
  );
}
