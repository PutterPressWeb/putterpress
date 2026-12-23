'use client';
import {useActionState,useState} from 'react';
import {beginLogin,signIn,requestSetup} from './actions';
import styles from '../../components/portal/portal.module.css';
export default function LoginForm({enabled}){
 const [start,begin,pending]=useActionState(beginLogin,{});
 const [login,submit,signing]=useActionState(signIn,{});
 const [reset,sendReset,resending]=useActionState(requestSetup,{});
 const [edit,setEdit]=useState(false);
 const [email,setEmail]=useState('');
 const stage=start.stage==='password'&&!edit;
 return <div className={styles.authForm}>
 {!enabled&&<p className={styles.notebox}>Preview only — password emails and sign-in are not active here.</p>}
 {!stage?<form action={begin} onSubmit={()=>setEdit(false)}><label htmlFor="email">Email address</label><input id="email" name="email" type="email" inputMode="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)}/>{start.error&&<p role="alert" className={styles.error}>{start.error}</p>}<button className={styles.primary} disabled={pending}>{pending?'Checking…':'Continue'} <span>→</span></button></form>:<>
 <div className={styles.emailLine}><strong>{start.email}</strong><button type="button" onClick={()=>setEdit(true)}>Change</button></div>
 <p className={styles.notebox}>{reset.message||start.message}</p>
 <form action={submit}><input type="hidden" name="email" value={start.email}/><label htmlFor="password">Password</label><input id="password" type="password" name="password" autoComplete="current-password" required maxLength={128}/>{login.error&&<p role="alert" className={styles.error}>{login.error}</p>}<button className={styles.primary} disabled={signing}>{signing?'Signing in…':'Log in'} <span>→</span></button></form>
 <form action={sendReset}><input type="hidden" name="email" value={start.email}/><button className={styles.textButton} disabled={resending}>{resending?'Requesting…':'Set up or reset password'}</button></form>
 </>}
 <p className={styles.authFoot}>New to Putter Press? <a href="/register">Create an account</a></p>
 </div>;
}
