'use client';
import {useActionState} from 'react';
import {requestLoginReminder} from './actions';
import styles from '../../components/portal/portal.module.css';
export default function ForgotEmailForm({enabled}){
 const [state,submit,pending]=useActionState(requestLoginReminder,{});
 return <div className={styles.authForm}>
 {state.stage==='check-email'?<div className={styles.notebox} role="status"><strong>Check your inbox and junk folder</strong><p>{state.message}</p><p>Still can't find your login email? <a href="/#contact">Contact our team</a> for help.</p></div>:<><form action={submit}><label htmlFor="recovery-email">An email address you have access to</label><input id="recovery-email" type="email" name="email" autoComplete="email" inputMode="email" maxLength={254} required placeholder="you@example.com"/><p className={styles.small}>Try the business or verified personal email address you added to your account. We will only send a reminder to an address already verified on an account.</p>{state.error&&<p className={styles.error} role="alert">{state.error}</p>}<button className={styles.primary} disabled={pending||!enabled}>{pending?'Requesting…':'Send login reminder'} <span>→</span></button></form><p className={styles.authFoot}>No access to either email address? <a href="/#contact">Contact us for help.</a></p></>}
 <a className={styles.loginRecoveryLink} href="/login">← Back to log in</a>
 </div>;
}
