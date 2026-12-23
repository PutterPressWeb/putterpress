'use client';
import {useActionState} from 'react';
import {beginAdminRegistration} from '../login/actions';
import styles from '../../components/portal/portal.module.css';
export default function AdminRegisterForm({enabled}){
 const [state,submit,pending]=useActionState(beginAdminRegistration,{});
 return <div className={styles.authForm}>
  {!enabled&&<p className={styles.notebox}>Preview only — setup emails are not active here.</p>}
  {state.stage==='check-email'?<>
    <div className={styles.notebox} role="status"><strong>{enabled?'Check your inbox and junk folder':'Email setup preview'}</strong><p style={{margin:'8px 0 0'}}>{state.message}</p><p style={{margin:'8px 0 0',overflowWrap:'anywhere'}}><strong>{state.email}</strong></p>{enabled&&<p style={{margin:'8px 0 0'}}>Open the link in your email to choose your password. It may take a few minutes to arrive.</p>}</div>
    <p className={styles.authFoot}><a href="/admin-register">Use a different email address</a></p>
   </>:<form action={submit}>
    <label htmlFor="email">Putter Press email address</label>
    <input id="email" name="email" type="email" inputMode="email" autoComplete="email" required placeholder="you@putterpress.com"/>
    {state.error&&<p role="alert" className={styles.error}>{state.error}</p>}
    <button className={styles.primary} disabled={pending}>{pending?'Checking…':'Send password setup link'} <span>→</span></button>
   </form>}
  <p className={styles.authFoot}>Already set up? <a href="/login">Log in</a></p>
 </div>
}
