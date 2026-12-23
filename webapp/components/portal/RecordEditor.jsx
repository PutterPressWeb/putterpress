'use client';
import {useActionState} from 'react';
import {formatSubscription} from '../../lib/record-review';
import styles from './portal.module.css';
export default function RecordEditor({record,action,admin=false,accountEmail}){
 const [state,submit,pending]=useActionState(action,{});
 return <form action={submit} className={styles.recordEditor}>
  <input type="hidden" name="recordId" value={record.id}/>
  <input type="hidden" name="revision" value={record.manual_revision_id||''}/>
  <div className={styles.editGrid}>
   <label className={styles.editField}>Recipient name<input name="recipient_name" required maxLength={200} defaultValue={record.recipient_name||''}/></label>
   <label className={styles.editField}>Job title<input name="job_title" maxLength={150} defaultValue={record.job_title||''}/></label>
   {admin?<><label className={styles.editField}>Contact email<input name="email" type="email" maxLength={254} defaultValue={record.email||''}/></label><label className={styles.editField}>Club / organisation (mailing list)<input name="club_name" maxLength={300} defaultValue={record.club_name||''}/></label></>:<>
    <div><span className={styles.small}>Account email (verified)</span><p>{accountEmail}</p></div><div><span className={styles.small}>Club / organisation</span><p>{record.club_name||'Not specified'}</p></div>
   </>}
   <label className={styles.editField+' '+styles.editWide}>Mailing address<textarea name="address" maxLength={2000} required={record.medium==='print'} defaultValue={record.address||''} rows={4}/></label>
   <label className={styles.editField}>Postcode<input name="postcode" maxLength={32} defaultValue={record.postcode||''}/></label>
   <div><span className={styles.small}>Subscription</span><p><strong>{formatSubscription(record)}</strong></p></div>
   {admin&&<label className={styles.editField+' '+styles.editWide}>Reason for correction<input name="reason" required maxLength={500} placeholder="e.g. Address corrected following email request"/></label>}
  </div>
  <p className={styles.small}>{admin?'Changing the club / organisation name places the club link back into review. The original record and existing subscription are preserved.':'You can update your name, role and mailing address. Contact Putter Press if you need to change your club or account email.'}</p>
  {state?.error&&<p role="alert" className={styles.error}>{state.error}</p>}
  <div className={styles.editActions}><button type="submit" className={styles.save} disabled={pending}>{pending?'Saving…':'Save changes'}</button><a className={styles.reviewLink} href={admin?'/admin/subscribers?source=original':'/dashboard'}>Cancel</a></div>
 </form>
}
