'use client';
import {useActionState,useEffect,useState} from 'react';
import {setPassword} from '../login/actions';
import PasswordInput from '../../components/portal/PasswordInput';
import styles from '../../components/portal/portal.module.css';
export default function SetupForm(){
 const [token,setToken]=useState(null);const [source,setSource]=useState('web');
 const [state,submit,pending]=useActionState(setPassword,{});
 useEffect(()=>{const value=new URLSearchParams(window.location.hash.slice(1)).get('token');setToken(value||'');const sourceParam=new URLSearchParams(window.location.hash.slice(1)).get('source');if(['tgb','gk'].includes(sourceParam))setSource(sourceParam);if(window.location.hash)window.history.replaceState(null,'',window.location.pathname);},[]);
 if(token===null)return <p>Checking your setup link…</p>;
 if(!token)return <p className={styles.notebox}>Open the link from your email, or <a href="/login">request a new setup link</a>.</p>;
 return <div className={styles.authForm}><form action={submit}><input type="hidden" name="token" value={token}/><input type="hidden" name="source" value={source}/><label htmlFor="new-password">Choose a password</label><PasswordInput id="new-password" name="password" autoComplete="new-password" minLength={12} description="new password"/><p className={styles.small}>At least 12 characters. A unique passphrase works well.</p><label htmlFor="confirm">Confirm password</label><PasswordInput id="confirm" name="confirm" autoComplete="new-password" minLength={12} description="password confirmation"/>{state.error&&<p className={styles.error} role="alert">{state.error}</p>}<button className={styles.primary} disabled={pending}>{pending?'Setting password…':'Set password and log in'} <span>→</span></button></form></div>;
}
