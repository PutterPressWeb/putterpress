'use client';
import {useActionState,useState} from 'react';
import {saveContactPreferences,sendAdditionalVerification} from './actions';
import styles from '../../components/portal/reader.module.css';
function Feedback({state}){return <>{state.error&&<p role="alert" className={styles.error}>{state.error}</p>}{state.success&&<p role="status" className={styles.success}>{state.success}</p>}</>}
export function ContactFields({preferences,accountEmail}){
 const [kind,setKind]=useState(preferences?.account_email_kind||'business'),[additional,setAdditional]=useState(preferences?.additional_email||'');
 const verified=!!preferences?.additional_email_verified_at&&additional.trim().toLowerCase()===preferences.additional_email;
 const [delivery,setDelivery]=useState(preferences?.delivery_address||'account');
 return <>
 <fieldset className={styles.preferenceGroup}><legend>Email addresses</legend>
 <p className={styles.muted}>Your verified login email: <strong>{accountEmail}</strong>. We encourage you to use your business email wherever possible. Adding and verifying your personal email helps you remember your login if you change club or employer.</p>
 <label className={styles.choiceLabel}><input type="radio" name="account_email_kind" value="business" checked={kind==='business'} onChange={()=>setKind('business')}/>This is my business email address</label>
 <label className={styles.choiceLabel}><input type="radio" name="account_email_kind" value="personal" checked={kind==='personal'} onChange={()=>setKind('personal')}/>This is my personal email address</label>
 <label htmlFor="additional-email">{kind==='business'?'Personal email address':'Business email address'} (optional)</label>
 <input id="additional-email" name="additional_email" type="email" autoComplete="email" maxLength={254} value={additional} onChange={event=>{setAdditional(event.target.value);if(event.target.value.trim().toLowerCase()!==preferences?.additional_email)setDelivery('account');}} placeholder={kind==='business'?'you@example.com':'you@yourclub.co.uk'}/>
 {additional&&<p className={styles.muted}>{verified?'Additional address verified — you can also use it to request a login email reminder.':'Save and verify this address before choosing it for email delivery. A verified additional address can also be used to request a login email reminder.'}</p>}
 <label htmlFor="delivery-address">Send my magazines and selected updates to</label>
 <select id="delivery-address" name="delivery_address" value={verified?delivery:'account'} onChange={event=>setDelivery(event.target.value)}><option value="account">My login email</option>{verified&&<option value="additional">My additional email</option>}</select>
 </fieldset>
 <fieldset className={styles.preferenceGroup}><legend>Keep up to date</legend>
 <p className={styles.muted}>Choose the extra email updates you’d like from Putter Press and our magazines. These are optional and separate from your digital magazine subscriptions.</p>
 <label className={styles.choiceLabel}><input type="checkbox" name="newsletters" value="yes" defaultChecked={preferences?.newsletters||false}/><span><strong>Email newsletters</strong><small>Industry updates, features and magazine news.</small></span></label>
 <label className={styles.choiceLabel}><input type="checkbox" name="job_opportunities" value="yes" defaultChecked={preferences?.job_opportunities||false}/><span><strong>Job opportunities</strong><small>Vacancies and career opportunities across golf.</small></span></label>
 <label className={styles.choiceLabel}><input type="checkbox" name="breaking_news" value="yes" defaultChecked={preferences?.breaking_news||false}/><span><strong>Major breaking news stories</strong><small>Important news as it happens.</small></span></label>
 <p className={styles.muted}>You can change your choices at any time from your reader account.</p>
 </fieldset>
 </>;
}
export default function ContactPreferencesForm({preferences,accountEmail}){
 const [state,submit,pending]=useActionState(saveContactPreferences,{}),[verification,send,sending]=useActionState(sendAdditionalVerification,{});
 return <><form action={submit} className={styles.form}><ContactFields key={(preferences?.additional_email||'')+String(preferences?.additional_email_verified_at||'')+String(preferences?.updated_at||'')} preferences={preferences} accountEmail={accountEmail}/><Feedback state={state}/><button className={styles.button} disabled={pending}>{pending?'Saving…':'Save email preferences'}</button></form>
 {preferences?.additional_email&&!preferences.additional_email_verified_at&&<form action={send} className={styles.form}><div className={styles.note}>Your additional email address is saved but not yet verified.</div><button className={styles.secondary} disabled={sending}>{sending?'Sending…':'Send verification email'}</button><Feedback state={verification}/></form>}</>;
}
