'use client';

import { useState } from 'react';
import styles from './registration.module.css';

const choices = [
  { id: 'existing', label: 'I already receive a magazine', description: 'Confirm or update the name, club and mailing address we have for you.', action: 'Check my details', icon: 'mail' },
  { id: 'new', label: 'I’m new to the magazines', description: 'Join our reader community and choose which free digital editions to receive.', action: 'Register as a reader', icon: 'device' },
];

export default function RegistrationChoices() {
  const [choice, setChoice] = useState(null);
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
            <p>This is a design preview. Reader registration is not open yet, and no personal details have been collected.</p>
            <button type="button" onClick={() => setChoice(null)} className={styles.dismiss}>Got it</button>
          </div>
        )}
      </div>
    </>
  );
}
