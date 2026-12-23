'use client';
import {useActionState} from 'react';
import {decidePrint} from '../../app/admin/print/actions';
import styles from './portal.module.css';
export default function PrintDecisionForm({requestId}){
 const [state,action,pending]=useActionState(decidePrint,{});
 return <form action={action} className={styles.recordEditor}>
  <input type="hidden" name="requestId" value={requestId}/>
  <label className={styles.editField}>Decision reason<input name="reason" required maxLength={500} placeholder="Reason for approving or declining the request"/></label>
  {state?.error&&<p className={styles.error} role="alert">{state.error}</p>}
  {state?.success&&<p className={styles.success} role="status">{state.success}</p>}
  <div className={styles.editActions}><button className={styles.save} name="decision" value="approve" disabled={pending||!!state?.success}>Approve free print</button><button className={styles.clearFilters} name="decision" value="decline" disabled={pending||!!state?.success}>Decline request</button></div>
 </form>
}
