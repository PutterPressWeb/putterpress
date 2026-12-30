'use client';
import {useState} from 'react';
import styles from './portal.module.css';
export default function PasswordInput({id,name,autoComplete,minLength,maxLength=128,required=true,description='password'}){
 const [visible,setVisible]=useState(false);
 return <div className={styles.passwordField}>
  <input id={id} name={name} type={visible?'text':'password'} autoComplete={autoComplete} minLength={minLength} maxLength={maxLength} required={required} autoCapitalize="none" spellCheck={false}/>
  <button type="button" className={styles.passwordToggle} aria-controls={id} aria-label={(visible?'Hide ':'Show ')+description} onClick={()=>setVisible(v=>!v)}>{visible?'Hide':'Show'}</button>
 </div>;
}
