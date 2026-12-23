'use client';
import {useActionState,useState} from 'react';
import {beginLogin,signIn,requestSetup} from './actions';
import styles from '../../components/portal/portal.module.css';

function CheckEmail({email,message,enabled,changeEmail,usePassword}){
 return <>
  <div className={styles.notebox} role="status">
   <strong>{enabled?'Check your inbox and junk folder':'Email setup preview'}</strong>
   <p style={{margin:'8px 0 0'}}>{message}</p>
   <p style={{margin:'8px 0 0',overflowWrap:'anywhere'}}><strong>{email}</strong></p>
   {enabled&&<p style={{margin:'8px 0 0'}}>Open the link in the email to choose your password. It may take a few minutes to arrive.</p>}
  </div>
  <button type="button" className={styles.textButton} onClick={changeEmail}>Use a different email address</button>
  <p className={styles.authFoot}>Already have a password? <button type="button" className={styles.textButton} onClick={usePassword}>Log in with your password</button></p>
 </>;
}
function FirstVisit({enabled,email,setEmail,changeEmail,usePassword}){
 const [state,submit,pending]=useActionState(beginLogin,{});
 if(state.stage==='check-email')return <CheckEmail email={state.email} message={state.message} enabled={enabled} changeEmail={changeEmail} usePassword={usePassword}/>;
 return <>
  <form action={submit}>
   <label htmlFor="email">Email address</label>
   <input id="email" name="email" type="email" inputMode="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)}/>
   {state.error&&<p role="alert" className={styles.error}>{state.error}</p>}
   <button className={styles.primary} disabled={pending}>{pending?'Checking…':'Continue'} <span>→</span></button>
  </form>
  <p className={styles.authFoot}>Already have a password? <button type="button" disabled={pending} className={styles.textButton} onClick={usePassword}>Log in with your password</button></p>
 </>;
}
function PasswordLogin({enabled,email,setEmail,changeEmail,usePassword}){
 const [login,submit,signing]=useActionState(signIn,{});
 const [reset,sendReset,resending]=useActionState(requestSetup,{});
 if(reset.stage==='check-email')return <CheckEmail email={reset.email} message={reset.message} enabled={enabled} changeEmail={changeEmail} usePassword={usePassword}/>;
 return <>
  <form action={submit}>
   <label htmlFor="email">Email address</label>
   <input id="email" name="email" type="email" autoComplete="email" inputMode="email" required placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)}/>
   <label htmlFor="password">Password</label>
   <input id="password" type="password" name="password" autoComplete="current-password" required maxLength={128}/>
   {login.error&&<p role="alert" className={styles.error}>{login.error}</p>}
   <button className={styles.primary} disabled={signing||resending}>{signing?'Signing in…':'Log in'} <span>→</span></button>
  </form>
  <form action={sendReset}>
   <input type="hidden" name="email" value={email}/>
   {reset.error&&<p role="alert" className={styles.error}>{reset.error}</p>}
   <button className={styles.textButton} disabled={resending||signing}>{resending?'Requesting…':'Forgot your password? Request a setup or reset link'}</button>
  </form>
  <button type="button" className={styles.textButton} disabled={signing||resending} onClick={changeEmail}>Back to email setup</button>
 </>;
}
export default function LoginForm({enabled}){
 const [mode,setMode]=useState('first-visit');
 const [email,setEmail]=useState('');
 const [attempt,setAttempt]=useState(0);
 const changeEmail=()=>{setMode('first-visit');setAttempt(x=>x+1);};
 const usePassword=()=>{setMode('password');setAttempt(x=>x+1);};
 const props={enabled,email,setEmail,changeEmail,usePassword};
 return <div className={styles.authForm}>
  {!enabled&&<p className={styles.notebox}>Preview only — password emails and sign-in are not active here.</p>}
  {mode==='first-visit'?<FirstVisit key={attempt} {...props}/>:<PasswordLogin key={attempt} {...props}/>}
  <p className={styles.authFoot}>New to Putter Press? <a href="/register">Create an account</a></p>
 </div>;
}
