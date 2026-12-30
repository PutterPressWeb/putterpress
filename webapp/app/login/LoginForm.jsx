'use client';
import {useActionState,useState} from 'react';
import {signIn,requestSetup} from './actions';
import PasswordInput from '../../components/portal/PasswordInput';
import styles from '../../components/portal/portal.module.css';

export default function LoginForm({enabled}){
 const [email,setEmail]=useState('');
 const [login,submit,signing]=useActionState(signIn,{});
 const [reset,sendReset,resending]=useActionState(requestSetup,{});
 return <div className={styles.authForm}>
  {!enabled&&<p className={styles.notebox}>Preview only — password emails and sign-in are not active here.</p>}
  {reset.stage==='check-email'?<>
   <div className={styles.notebox} role="status"><strong>{enabled?'Check your inbox and junk folder':'Email setup preview'}</strong><p style={{margin:'8px 0 0'}}>{reset.message}</p><p style={{margin:'8px 0 0',overflowWrap:'anywhere'}}><strong>{reset.email}</strong></p>{enabled&&<p style={{margin:'8px 0 0'}}>Open the link to reset your password.</p>}</div>
   <p className={styles.authFoot}><a href="/login">Back to log in</a></p>
  </>:<>
   <form action={submit}>
    <label htmlFor="email">Email address</label>
    <input id="email" name="email" type="email" autoComplete="email" inputMode="email" required placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)}/>
    <label htmlFor="password">Password</label>
    <PasswordInput id="password" name="password" autoComplete="current-password"/>
    {login.error&&<p role="alert" className={styles.error}>{login.error}</p>}
    <button className={styles.primary} disabled={signing||resending}>{signing?'Signing in…':'Log in'} <span>→</span></button>
   </form>
   <div className={styles.loginHelp}><form action={sendReset}>
    <input type="hidden" name="email" value={email}/>
    {reset.error&&<p role="alert" className={styles.error}>{reset.error}</p>}
    <button className={styles.textButton} disabled={resending||signing}>{resending?'Requesting…':'Forgot your password?'}</button>
   </form><a href="/forgot-email">Forgot your login email?</a></div>
   <p className={styles.authFoot}>New to Putter Press? <a href="/register">Create an account</a></p>
  </>}
 </div>;
}
