'use client';
import {useEffect,useActionState,useState} from 'react';
import {verifyEmail} from './actions';
import styles from '../../components/portal/portal.module.css';
export default function VerifyForm(){
 const [token,setToken]=useState(null),[state,submit,pending]=useActionState(verifyEmail,{});
 useEffect(()=>{setToken(new URLSearchParams(location.hash.slice(1)).get('token')||'');if(location.hash)history.replaceState(null,'',location.pathname);},[]);
 if(state.success)return <><p className={styles.notebox} role="status">Your additional email address has been verified. You can now choose it as the destination for your magazines and optional updates in your reader account.</p><a href="/dashboard" className={styles.primary}>Go to my account →</a></>;
 if(token===null)return <p>Checking your link…</p>;
 if(!token)return <p className={styles.notebox}>Open the verification link in your email, or request a new one in <a href="/dashboard">your reader account</a>.</p>;
 return <div className={styles.authForm}><p>Confirm this address belongs to you. This does not sign you in or change your account email.</p><form action={submit}><input type="hidden" name="token" value={token}/>{state.error&&<p className={styles.error} role="alert">{state.error}</p>}<button disabled={pending} className={styles.primary}>{pending?'Verifying…':'Verify this email address'} →</button></form></div>;
}
